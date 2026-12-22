---
description: The terms used in the MEDfl app and in this documentation.
---

# Glossary

## Federated learning

**Aggregation**\
The step where the server combines the model updates of the clients into one global model.

**Aggregation strategy**\
The rule the server uses to run training and aggregate the updates, for example FedAvg, FedProx or FedMedian. Set in the **FL Strategy** node.

**Client**\
A participant that trains the model on its own data. In simulation, a CSV file. In the real world, a site running the MEDfl client.

**Differential privacy (DP)**\
A technique that adds calibrated noise during training, so the model cannot reveal information about one individual. Its strength is set by parameters such as **delta** and **alpha**: more privacy usually means a lower model performance.

**FedAvg**\
Federated Averaging, the most common aggregation strategy: the global model is the average of the client models, weighted by the number of rows of each client.

**Federated learning (FL)**\
Training one model on data held at several sites, without moving the data. Only model updates are shared.

**Global model**\
The model held by the server, built by aggregating the client updates at each round.

**Local epochs**\
The number of passes over its own data that each client makes during one round.

**Round**\
One cycle of federated training: the server sends the global model, the clients train it locally, the server aggregates their updates.

**Server**\
The central participant that coordinates training and aggregates the updates. In the real world, the coordinator's computer.

**Transfer learning**\
Starting training from a model trained before, instead of from scratch. For example, a model trained in simulation can be the starting point of a real-world run.

## The MEDfl app

**Configuration**\
One path through the nodes of a scene. A scene with two models has two configurations. **Run** trains every configuration in turn, so you can compare them.

**Master dataset**\
The dataset selected in the **Dataset** node. It defines the columns and the target that every client dataset must have.

**Node**\
A block of a scene, such as Dataset, Network, Model, Optimize or FL Strategy. Each node holds one part of the settings of the experiment.

**Post-training options**\
Steps that run after training: federated SHAP, threshold optimization, holdout test, and saving the final model.

**Scene**\
The canvas where you build an experiment by connecting nodes. Saved as an `.fl` file.

**Test node / Train node**\
A client in simulation is either a **train node** (it trains the model and evaluates it) or a **test node** (it only evaluates it).

**Workspace**\
The folder where the app keeps your data, scenes, experiments and results.

## Evaluation

**AUC**\
Area under the ROC curve: how well the model separates the two classes, from 0.5 (chance) to 1 (perfect).

**Federated SHAP**\
SHAP values computed on each client to explain which features drive the model's predictions. Only the SHAP values leave the clients.

**Holdout set**\
Data never used for training or for tuning, kept to measure the final performance without bias. In the real world, the `holdout.csv` file of each site.

**Hyperparameter optimization**\
The search for good model settings (learning rate, layers, depth...) before federated training, with Optuna or a grid search. Results are saved as `.medflopt` files.

**Sensitivity / Specificity**\
The share of positive cases correctly predicted (sensitivity), and of negative cases correctly predicted (specificity).

**Threshold optimization**\
Choosing the probability above which a prediction counts as positive. MEDfl offers **Youden's J** (the best balance of sensitivity and specificity) or a **target sensitivity**.

**Training, validation and test sets**\
The split of each client's data: the model learns on the training set, is tuned on the validation set, and is evaluated on the test set.

## Real-world deployment

**Coordinator**\
The person, and computer, that runs the MEDfl app, acts as the server and runs the study.

**MEDfl client (agent)**\
The small program that runs in the background on a site's computer. It connects to the coordinator, trains the model on the site's data and sends back the updates.

**Site**\
One dataset taking part in a real-world study, for example one hospital. One computer can hold one site or several.

**Site operator**\
The person who prepares a site's computer and its data.

**Tailscale**\
The private, encrypted network that connects the coordinator and the sites. Each study has its own Tailscale network.

**Tags (`tag:server`, `tag:medfl-client`)**\
Tailscale labels that mark the coordinator's computer and the sites' computers. They control which machine can reach which.
