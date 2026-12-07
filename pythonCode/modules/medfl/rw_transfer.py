"""
Transfer learning in the real world from a model saved by the simulation (.medflmodel, Post-training > Save model).

A simulation model cannot be loaded as is by the real-world clients:
  - its network is MEDfl's simulation BinaryClassifier (layers.<i>: Linear + ReLU, no BatchNorm), while the clients
    build MEDfl.rw.model.Net. Net(hidden_dims=[h] * n, batchnorm=False, activation="relu") computes exactly the same
    function, so the weights are renamed (layers.<i> -> blocks.<i>.lin, last layer -> out);
  - it was trained on data filled with column means and standardized with the simulation scaler: the clients
    apply the same preprocessing (MEDfl.rw.model.FeaturePreprocessor), with the features in the model's order.

The architecture and preprocessing are sent to the clients by the strategy (MEDfl.rw.strategy.Strategy).
"""
import io
import json
import os
import re
import zipfile

MODEL_PACKAGE_EXTENSION = ".medflmodel"


class TransferModel:
    """What the real-world server needs from a simulation model."""

    def __init__(self, path, weights, architecture, preprocessing, metadata):
        self.path = path
        self.weights = weights  # numpy arrays, in the order of Net.state_dict()
        self.architecture = architecture  # {hidden_dims, batchnorm, activation, dropout}
        self.preprocessing = preprocessing  # {features, fill_values, mean, scale}
        self.metadata = metadata

    @property
    def features(self):
        return self.preprocessing["features"]

    @property
    def target(self):
        return self.metadata.get("target")

    def summary(self):
        return {
            "file": os.path.basename(self.path),
            "target": self.target,
            "features": self.features,
            "architecture": self.architecture,
        }


def read_package_metadata(path):
    """metadata.json of a .medflmodel file, checked for a simulation neural network."""
    if not str(path).lower().endswith(MODEL_PACKAGE_EXTENSION):
        raise ValueError(
            "Real-world transfer learning needs a model saved by the simulation (.medflmodel, "
            "Post-training > Save model): a bare .pth file does not say which features it uses "
            "nor how the data was scaled.")
    if not os.path.exists(path):
        raise FileNotFoundError(f"Pretrained model not found: {path}")
    with zipfile.ZipFile(path) as package:
        metadata = json.loads(package.read("metadata.json"))

    if metadata.get("format") != "medflmodel":
        raise ValueError(f"{os.path.basename(path)} is not a MEDfl simulation model")
    model = metadata.get("model") or {}
    if model.get("type") != "nn":
        raise ValueError(f"{os.path.basename(path)} is a {model.get('type')} model: only neural networks can be "
                         f"used for transfer learning")
    if metadata.get("task", "binary") != "binary":
        raise ValueError(f"{os.path.basename(path)} is a {metadata.get('task')} model: only binary classifiers "
                         f"are supported")
    architecture = model.get("architecture") or {}
    if architecture.get("class") != "BinaryClassifier":
        raise ValueError(f"Unsupported network '{architecture.get('class')}' in {os.path.basename(path)}")
    return metadata


def _preprocessing_from_metadata(metadata):
    features = list(metadata.get("features") or [])
    preprocessing = metadata.get("preprocessing") or {}
    scaler = preprocessing.get("scaler") or {}
    if not features:
        raise ValueError("The model does not list its features")
    if scaler.get("type") != "standard" or not scaler.get("mean") or not scaler.get("scale"):
        raise ValueError("The model does not contain its feature scaler (save it again from the simulation)")
    fill_values = (preprocessing.get("missing_values") or {}).get("fallback_values") or scaler["mean"]
    if not (len(scaler["mean"]) == len(scaler["scale"]) == len(fill_values) == len(features)):
        raise ValueError("The model's scaler does not match its features")
    return {
        "features": features,
        "fill_values": [float(v) for v in fill_values],
        "mean": [float(v) for v in scaler["mean"]],
        "scale": [float(v) for v in scaler["scale"]],
    }


def _simulation_layers(state_dict):
    """Weights and biases of the BinaryClassifier, by layer index."""
    layers = {}
    for key, tensor in state_dict.items():
        match = re.fullmatch(r"layers\.(\d+)\.(weight|bias)", key)
        if match is None:
            raise ValueError(f"Unexpected weight '{key}' in the simulation model")
        layers.setdefault(int(match.group(1)), {})[match.group(2)] = tensor
    indices = sorted(layers)
    if len(indices) < 2 or indices != list(range(len(indices))) or any(set(layers[i]) != {"weight", "bias"} for i in indices):
        raise ValueError("The simulation model must have layers.0 ... layers.N, each with a weight and a bias")
    return [layers[i] for i in indices]


def load_simulation_model(path):
    """Reads a .medflmodel saved by the simulation and converts it for the real-world Net."""
    import torch
    from MEDfl.rw.model import Net

    metadata = read_package_metadata(path)
    preprocessing = _preprocessing_from_metadata(metadata)

    with zipfile.ZipFile(path) as package:
        model_file = (metadata.get("model") or {}).get("file") or "model.pth"
        state_dict = torch.load(io.BytesIO(package.read(model_file)), map_location="cpu", weights_only=True)

    layers = _simulation_layers(state_dict)
    input_size = int(layers[0]["weight"].shape[1])
    if input_size != len(preprocessing["features"]):
        raise ValueError(f"The model has {input_size} inputs but lists {len(preprocessing['features'])} features")
    if int(layers[-1]["weight"].shape[0]) != 1:
        raise ValueError("The simulation model must have a single output (binary classifier)")

    hidden_dims = [int(layer["weight"].shape[0]) for layer in layers[:-1]]
    architecture = {"hidden_dims": hidden_dims, "batchnorm": False, "activation": "relu", "dropout": 0.0}

    # layers.<i> -> blocks.<i>.lin for the hidden layers, the last layer -> out
    converted = {}
    for index, layer in enumerate(layers):
        prefix = "out" if index == len(layers) - 1 else f"blocks.{index}.lin"
        converted[f"{prefix}.weight"] = layer["weight"]
        converted[f"{prefix}.bias"] = layer["bias"]

    net = Net(input_size, hidden_dims=hidden_dims, batchnorm=False, activation="relu", dropout=0.0)
    try:
        net.load_state_dict(converted, strict=True)
    except RuntimeError as e:
        raise ValueError(f"The simulation model could not be converted to the real-world network: {e}")
    weights = [value.detach().cpu().numpy() for value in net.state_dict().values()]
    return TransferModel(path, weights, architecture, preprocessing, metadata)
