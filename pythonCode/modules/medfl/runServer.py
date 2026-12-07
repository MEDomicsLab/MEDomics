from turtle import pd

from MEDfl.rw.server import FederatedServer, Strategy
from MEDfl.LearningManager.model import Model
from MEDfl.rw.model import Net
import multiprocessing

import os
import json
import sys

from pathlib import Path

sys.path.append(
    str(Path(os.path.dirname(os.path.abspath(__file__))).parent.parent)
)

from med_libs.server_utils import go_print
from med_libs.GoExecutionScript import GoExecutionScript, parse_arguments
# this folder, for rw_holdout
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from rw_holdout import build_holdout_config
from rw_model_saving import model_saving_folder, write_model_metadata
from rw_transfer import load_simulation_model

go_print("Starting the Federated Learning Server...")
from datetime import datetime
import time

from MEDfl.LearningManager.shap import (
    SHAPConfig,
)


json_params_dict, id_ = parse_arguments()


class GoExecScriptRunPipelineFromMEDfl(GoExecutionScript):
    """
        This class is used to execute a process from Go

        Args:
            json_params: The json params of the execution
            _id: The id of the execution
    """

    def __init__(self, json_params: dict, _id: str = None):
        super().__init__(json_params, _id)
        self.results = {"data": "nothing to return"}
        self.server_process = None
        self.transfer_model = None
        self.model_folder = None

    def _start_server(self, json_config: dict):
        go_print(str(json_config))
        """The function that starts the Flower server."""
        go_print("Starting the Federated Learning Server with the following configuration:")

        initial_weights = None

        if json_config.get("use_transfer_learning", False):
            go_print("Transfer learning enabled. Loading the simulation model…")

            model_path = json_config.get("pretrained_model_path")
            if not model_path:
                raise ValueError("use_transfer_learning is true but no pretrained_model_path provided.")
            self.transfer_model = load_simulation_model(model_path)
            initial_weights = self.transfer_model.weights
            go_print(f"Pretrained simulation model: {self.transfer_model.summary()}")

            # the model was trained on its own features, in its order: they replace the selected columns
            selected = [f.strip() for f in str(json_config.get('features') or '').split(',') if f.strip()]
            model_features = self.transfer_model.features
            if selected != model_features:
                go_print(
                    "The features of the pretrained model are used instead of the selected columns. "
                    f"Not in the model: {[f for f in selected if f not in model_features]}; "
                    f"added from the model: {[f for f in model_features if f not in selected]}")
            json_config['features'] = ",".join(model_features)
            if self.transfer_model.target and self.transfer_model.target != json_config.get('target'):
                go_print(
                    f"Note: the pretrained model predicted '{self.transfer_model.target}' in the simulation, "
                    f"the clients' target column is '{json_config.get('target')}'")

        else:
            go_print("Transfer learning not enabled. Starting with random weights.")

        shap_config = None
         
        if json_config.get("flShapNode"):
            

            shap_config = SHAPConfig(
                enabled=True,

                # Required for XGBoost.
                explainer="gradient",

                # train, validation, or test
                data_split=json_config["flShapNode"].get("dataSplit", "validation"),

                # Used as TreeExplainer background data.
                background_size=json_config["flShapNode"].get("backgroundSize", 100),

                # Maximum samples explained per client.
                explanation_size=json_config["flShapNode"].get("explanationSize", 50),

                random_seed=json_config["flShapNode"].get("random_seed", 42),

                minimum_samples=json_config["flShapNode"].get("minimumSamples", 10),

                clipping_value=None,

                include_client_results=json_config["flShapNode"].get("includeClientResults", True),

            )

        # "Save the final model" (Post-training options): the strategy writes the last round's model there
        self.model_folder = model_saving_folder(json_config)
        if self.model_folder:
            go_print(f"The final model will be saved in: {self.model_folder}")

        custom_strategy = Strategy(
            name=json_config['strategy_name'],
            fraction_fit=json_config['fraction_fit'],
            min_fit_clients=json_config['min_fit_clients'],
            min_evaluate_clients=json_config['min_evaluate_clients'],
            min_available_clients=json_config['min_available_clients'],
            initial_parameters=initial_weights , 
            local_epochs=json_config['local_epochs'],
            learning_rate=json_config['learning_rate'],
            optimizer_name=json_config['optimizer'],
            threshold=json_config['threshold'],
            savingPath=self.model_folder,
            # only the final round is saved, when "Save the final model" is on (no savingPath otherwise)
            saveOnRounds=int(json_config['num_rounds']),
            total_rounds=json_config['num_rounds'],
            
            features=json_config['features'],
            target=json_config['target'],
            val_fraction=json_config['val_fraction'],
            test_fraction=json_config['test_fraction'],
            split_mode=json_config['split_mode'],
            id_col=json_config['id_col'],
            client_fractions=json_config['client_fractions'],
            **self._transfer_strategy_settings(),
        )

        holdout_config = build_holdout_config(json_config)
        if holdout_config is not None:
            go_print(f"Federated holdout test enabled: {holdout_config}")

        server = FederatedServer(
            host="0.0.0.0",
            port=json_config['port'],
            num_rounds=json_config['num_rounds'],
            strategy=custom_strategy,
            shap_config=shap_config,
            holdout_config=holdout_config,
        )
        self.server = server
        server.start()

    def _transfer_strategy_settings(self):
        """Architecture and preprocessing of the pretrained simulation model, for the MEDfl strategy."""
        if self.transfer_model is None:
            return {}
        import inspect
        parameters = inspect.signature(Strategy.__init__).parameters
        if "model_architecture" not in parameters or "preprocessing" not in parameters:
            raise ValueError(
                "The MEDfl version installed with the app cannot use a pretrained simulation model in the real world. "
                "Update MEDfl.")
        return {
            "model_architecture": self.transfer_model.architecture,
            "preprocessing": self.transfer_model.preprocessing,
        }

    def _custom_process(self, json_config: dict) -> dict:
        """Start the server as a subprocess and return its PID."""
        go_print("Starting server in the same Python process...")
        self._start_server(json_config)
        saved_model = None
        if self.model_folder:
            num_features = len([f for f in str(json_config.get('features') or '').split(',') if f.strip()])
            transfer = self.transfer_model
            saved_model = write_model_metadata(
                self.model_folder, json_config, "nn",
                {"architecture": {"class": "MEDfl.rw.model.Net", "input_size": num_features,
                                  **(transfer.architecture if transfer else {"hidden_layers": "MEDfl default"}),
                                  "output": "logit (apply a sigmoid to get the probability)",
                                  "weights": "numpy arrays of the state_dict values, in order (np.savez)"},
                 **({"pretrained_from": transfer.summary()} if transfer else {})},
                self.server.federated_holdout_result,
                preprocessing=transfer.preprocessing if transfer else None,
            )
            go_print(f"Final model: {saved_model}")
        self.results = {
            "status": "server_stopped",
            "shap_results": self.server.federated_shap_result,
            "holdout_results": self.server.federated_holdout_result,
            "saved_model": saved_model,
        }
        return self.results


go_print("Parsing the arguments and starting the Federated Learning Server...")
fl_pipeline = GoExecScriptRunPipelineFromMEDfl(json_params_dict, id_)
fl_pipeline.start()