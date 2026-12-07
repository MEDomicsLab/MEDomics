"""
Saves the final global model of a real-world run ("Save the final model" of the Post-training options).

The MEDfl strategies already write the global model of the last round in their savingPath
(round_<N>_final_model.npz for the neural network, round_<N>_final_model.ubj for XGBoost). This module chooses
that folder (one folder per saved model, in the models folder of the app) and writes a metadata.json next to the
model file once the server has stopped: features, target, decision threshold (the optimized one when the
threshold optimization ran), training settings.

Unlike the simulation .medflmodel files, the real-world clients do not share a feature scaler: the model was
trained on the client data as is (no scaling), which metadata.json records.
"""
import json
import os
from datetime import datetime

from model_package import safe_file_name


def _as_bool(value, default):
    if value is None or value == "":
        return default
    if isinstance(value, str):
        return value.strip().lower() not in ("false", "0", "no")
    return bool(value)


def model_saving_folder(json_config):
    """
    Folder where the final model of this run is saved, created here, or None when the model is not saved.
    A name already used gets the date and time added, so a saved model is never overwritten.
    """
    saving = json_config.get("flModelSaving") or {}
    if not _as_bool(saving.get("saveModel"), False):
        return None
    models_folder = json_config.get("modelsFolder")
    if not models_folder:
        raise ValueError("Save the final model is on but no models folder was given")

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    custom_name = str(saving.get("modelName") or "").strip()
    index = int(json_config.get("configIndex") or 0) + 1
    if custom_name:
        name = f"{custom_name}_config{index}" if int(json_config.get("configCount") or 1) > 1 else custom_name
    else:
        name = f"{json_config.get('sceneName') or 'real_world'}_config{index}_{timestamp}"
    name = safe_file_name(name)
    if os.path.exists(os.path.join(models_folder, name)):
        name = f"{name}_{timestamp}"

    folder = os.path.join(models_folder, name)
    os.makedirs(folder, exist_ok=True)
    return folder


def _final_model_file(folder):
    files = sorted(file for file in os.listdir(folder) if "_final_model." in file)
    return files[-1] if files else None


def write_model_metadata(folder, json_config, backend, model_info, holdout_result=None, preprocessing=None):
    """
    Writes metadata.json next to the final model saved by the strategy.
    preprocessing: the scaler of a pretrained simulation model the clients applied (transfer learning), if any.
    Returns {"name", "path", "model_file"} or {"error": ...}; never raises (the training itself succeeded).
    """
    try:
        model_file = _final_model_file(folder)
        if model_file is None:
            return {"path": folder, "error": "The server did not save a final model (did the last round complete?)"}

        threshold = float(json_config.get("threshold") or 0.5)
        selection = (holdout_result or {}).get("threshold_selection")
        if selection and selection.get("status") == "completed":
            threshold = selection["threshold"]
        else:
            selection = None

        features = [f.strip() for f in str(json_config.get("features") or "").split(",") if f.strip()]
        metadata = {
            "format": "medfl-rw-model",
            "created": datetime.now().isoformat(timespec="seconds"),
            "name": os.path.basename(folder),
            "target": json_config.get("target"),
            "task": json_config.get("xgb_task", "binary") if backend == "xgboost" else "binary",
            "features": features,
            "preprocessing": (
                {
                    "missing_values": {"strategy": "mean", "fallback_values": preprocessing["fill_values"]},
                    "scaler": {"type": "standard", "mean": preprocessing["mean"], "scale": preprocessing["scale"]},
                    "note": "Transfer learning: the clients filled missing values with their column means and "
                            "standardized the features with the scaler of the pretrained simulation model",
                }
                if preprocessing
                else {
                    "scaler": None,
                    "note": "The real-world clients train on their data as is: no scaling, rows with missing features are dropped",
                }
            ),
            "model": {"type": backend, "file": model_file, "threshold": threshold, **model_info},
            "threshold_selection": selection,
            "training": {
                "scene": json_config.get("sceneName"),
                "configuration": int(json_config.get("configIndex") or 0) + 1,
                "rounds": json_config.get("num_rounds"),
                "strategy": json_config.get("strategy_name") or json_config.get("xgb_mode"),
                "val_fraction": json_config.get("val_fraction"),
                "test_fraction": json_config.get("test_fraction"),
                "split_mode": json_config.get("split_mode"),
            },
        }
        with open(os.path.join(folder, "metadata.json"), "w", encoding="utf-8") as file:
            json.dump(metadata, file, indent=2, default=str)
        return {"name": os.path.basename(folder), "path": folder, "model_file": model_file}
    except Exception as e:
        return {"path": folder, "error": str(e)}
