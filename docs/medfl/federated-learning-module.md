# Federated Learning Module (MEDfl)

This page explains how to use the Federated Learning module of MEDomicsLab. It covers the screens of the application and the MEDfl package that runs the experiments.

## Introduction

Federated learning trains one model on data held at several sites, for example several hospitals. The data never leaves its site. Each site trains the model on its own data and sends only the model updates to a central server. The server combines the updates into one global model.

The module has two modes:

| Mode | What it does | When to use it |
|---|---|---|
| **Simulation** | Simulates a federated network on your computer. Each client is a CSV file. | To prepare and compare experiments before running them on real sites. |
| **Real world** | Trains across real computers (the clients), each running the MEDfl agent on its own data. The computers are connected through a private Tailscale network. | To train on data that cannot leave its site. |

Key features:

- **Decentralized training:** the raw data stays on each client. Only model updates go to the server.
- **Two model types:** neural network (PyTorch) and XGBoost.
- **Many aggregation strategies:** FedAvg, FedProx, FedMedian, FedAdam and other Flower strategies.
- **Differential privacy:** optional noise added during training to protect individual patients (neural network).
- **Hyperparameter optimization:** finds good model settings with Optuna or a grid search before federated training.
- **Transfer learning:** starts training from a model trained before.
- **Post-training options:** federated SHAP explanations, a holdout test, threshold optimization and saving the final model, turned on before the run.

## Video tutorial

{% embed url="<add the video link here>" %}

## Scenes

An experiment is built in a **scene**: a canvas where you drag nodes from the left panel and connect them. Save a scene with **Save scene**; scenes are stored in `EXPERIMENTS/FL/Sceans` as `.fl` files.

Every path through the nodes is one **configuration**. For example, if a Dataset node leads to two Model nodes, the scene has two configurations. **Run** lists all the configurations of the scene and runs each one in turn, so you can compare them.

## Simulation scene

### Nodes

| Node | Role | Main settings |
|---|---|---|
| **Dataset** | The master dataset. It defines the columns and the target that every client dataset must have. | CSV file, target column, test fraction, validation fraction |
| **Network** | Opens a sub-scene where you build the network: one Server node and the Client nodes. | (see below) |
| **Model** | The model to train. | Neural network or XGBoost (see below) |
| **Optimize** | Searches for the best hyperparameters before federated training. | Method, metric, trials, search ranges |
| **FL Strategy** | How the server runs training and combines the client updates. | Aggregation algorithm, client fractions, minimum clients, GPU or CPU |

#### Dataset node

Click **Select Dataset** to choose a CSV file, then choose the **target** column.

- **Test fraction** (default 0.15): share of each training client's rows kept as its test set.
- **Validation fraction** (default 0.2): share of the remaining rows kept as each training client's validation set.

#### Network node

Click the Network node to open its sub-scene. Add the nodes of the network there:

- **Server node:** the central server.
  - **Server rounds:** number of federated training rounds.
  - **Differential privacy:** *Activate* or *Deactivate*. When active, set **Delta** and **Alpha**.
- **Client nodes:** one per simulated site.
  - **Node's type:** *Train node* (trains the model) or *Test node* (only evaluates it).
  - **Dataset:** the client's CSV file. It must have the same columns as the master dataset.
  - **Holdout dataset** (optional): a CSV used by the *federated* holdout test (see [Post-training options](#post-training-options)). It must not contain training rows.
  - **View Dataset** shows the client's data.

#### Model node

Choose the model type in the node: **Neural network** or **XGBoost**.

**Neural network**, three ways to create it:

- **Transfer learning:** load a pretrained model file (a PyTorch `state_dict`). Give its number of layers and hidden size, then the optimizer, learning rate, threshold and local epochs.
- **MEDfl custom model:** set the hyperparameters yourself (model type, number of layers, hidden size, optimizer *Adam/SGD/RMSprop*, learning rate). To fill them from an earlier search, select a `.medflopt` file from the optimization results.
- **Create a model from scratch:** write your own model.

**XGBoost:** mode (bagging), evaluation metric (*auc, logloss, rmse, mae, mlogloss*), local boosting rounds per federated round, maximum tree depth and learning rate (eta).

#### Optimize node

Searches hyperparameters on the data centrally before federated training.

- **Method:** *Optuna central optimization* or *Grid search optimization*.
- **Optuna settings:** metric (*precision, accuracy, recall, f1, AUC*), direction (*maximize/minimize*), number of trials, sampler (*TPE, Random, Grid, CmaEs, GP, QMC, NSGA-II, PartialFixed*), and the min/max range of each hyperparameter.

Results are saved as `.medflopt` files, which the Model node can load.

#### FL Strategy node

- **Aggregation algorithm:** how the server combines the client updates, for example FedAvg, FedProx, FedMedian, FedAdam, FedAdagrad, FedAvgM, FedOpt, Bulyan, FaultTolerantFedAvg, or the DP versions DPFedAvgFixed and DPFedAvgAdaptive.
- **Training fraction / Evaluation fraction:** share of the clients used at each round for training and for evaluation.
- **Minimal used clients for training / for evaluation, Minimal available clients:** a round starts only when this many clients are available.
- **Client resources:** *Use GPU* or *Use only CPU*.

### Running a simulation

1. Build the scene and set the [post-training options](#post-training-options).
2. Click **Run**. The window lists the configurations of the scene.
3. Choose the MEDfl database file (an existing one or a new one).
4. Click **Run Pipeline**. A progress bar shows each step of each configuration.

## Real-world scene

In real-world mode, each client is a real computer that holds its own data. Before your first experiment, follow the first-time installation guide. It sets up Tailscale (the private network between the server and the clients) and the MEDfl agent on each client.

On each client:

- The agent runs in the background and connects to MEDomicsLab.
- The training data is the file `dataset.csv` in the agent's `data` folder.
- The agent installs the MEDfl version the server needs.

### Nodes

| Node | Role | Main settings |
|---|---|---|
| **Model** | The model to train (first node of the scene). | Same as in simulation |
| **FL Network** | Opens the network of real computers and checks it. | Clients taking part |
| **Optimize** | Hyperparameter search. | Same as in simulation |
| **ML Strategy** | Which columns to use and how to split each client's data. | Columns, split mode, fractions |
| **FL Strategy** | Settings of the federated server. | Server address, rounds, minimum clients, strategy |

#### FL Network node

Opening the node shows the machines of the Tailscale network:

- **The server:** the machine tagged `tag:server`, usually this computer.
- **The clients:** the machines tagged `tag:medfl-client`, each linked to the server.

A client shown as connected has its agent running. Click a machine to see its details (operating system, hardware, address).

Before running, **validate the network** in the network check window:

- select the clients that take part;
- check that each one is online and has its dataset;
- read the dataset statistics of each client and the columns they all share.

The node stays orange until the network is validated, then turns green.

#### ML Strategy node

- **Select the columns:** the features to use. Only columns present on every selected client are offered.
- **Split mode:**
  - **Global:** the same test fraction and validation fraction for every client.
  - **Per client:** a validation fraction for each client. Each client's test set is either a test fraction or a list of row IDs (**By test IDs**). **Verify IDs** checks that those IDs exist in that client's data.

#### FL Strategy node

- **Server address:** where the server listens, for example `0.0.0.0:8080`.
- **Number of rounds:** total training rounds.
- **Min available clients:** training starts when this many clients are connected.
- **Strategy:** the aggregation strategy, for example `FedAvg`.

### Running a real-world experiment

1. Check that the agents of the clients are running and that the FL Network node is validated (green).
2. Set the [post-training options](#post-training-options).
3. Click **Run**. The server starts, sends the configuration to the clients, and the training window shows:
   - the progress of each round;
   - the logs of the server and of each client;
   - the metrics as they arrive.

## Post-training options

The **Post-training options** button at the top right of both scenes opens a list of steps that run after training. Each step can be turned on or off and has its own settings. A badge on the button shows how many are on. The options are saved with the scene and apply to every configuration.

| Option | What it does | Settings |
|---|---|---|
| **Federated SHAP** | Explains the final model with SHAP values computed on each client. Only the SHAP values leave the clients, never the data. | Include client results. Advanced: explainer (recommended: gradient), data split (validation, train or test), background size, explanation size, minimum samples per client. |
| **Threshold optimization** | Chooses the decision threshold of the final model on the whole learning set: the train, validation and test rows of the training clients. Never on the holdout. | Criterion: *Youden's J* (best balance of sensitivity and specificity), or *Target sensitivity* (the highest threshold that reaches the sensitivity you set). |
| **Holdout test** | Tests the final model on data never used for training. Uses the optimized threshold if threshold optimization is on, otherwise the threshold you set. | Simulation: *Centralized* (one holdout file from `DATA/holdout`) or *Federated* (the holdout file of each Client node). Real world: the holdout file name in each client's data folder (default `holdout.csv`). Both: minimum samples per client, include client results. |
| **Save the final model** | Saves the final global model with its metadata (features, target, threshold, training settings). | Model name. Empty gives an automatic name (scene, configuration, date). |

Notes:

- The holdout test and threshold optimization are for **binary classification** only.
- In the real world, only summary numbers leave the clients, never their rows. A client with fewer usable rows than the minimum sends no results.
- Metrics on the learning set are optimistic, because the model was trained on these rows. The holdout test gives the unbiased estimate.
- Saved models go to `EXPERIMENTS/FL/Models`:
  - simulation: a `.medflmodel` file;
  - real world: a folder in `Models/RealWorld` with the model file and a `metadata.json`.

## Results

**Simulation:** for each configuration, the results window has these tabs:

- Training metrics, Evaluation metrics: loss, accuracy and AUC over the rounds;
- Client test results: AUC, accuracy, sensitivity, specificity, PPV, NPV, F1 for each client;
- Feature importance;
- SHAP values, Holdout results and Optimized threshold, when those options were on.

You can compare the results of several configurations.

**Real world:** the results window has these tabs:

- Overview: experiment configuration and global metrics over the rounds;
- Client performance: metrics for each client;
- Device details: hostname, operating system, last seen;
- SHAP, and Federated holdout test / Optimized threshold, when those options were on;
- Client datasets.

## The MEDfl package

The experiments run on **MEDfl**, an open-source Python package built on [Flower](https://flower.ai) (`pip install medfl`, source at [github.com/MEDomics-UdeS/MEDfl](https://github.com/MEDomics-UdeS/MEDfl)). MEDomicsLab installs and calls it for you.

| Part | Used for | Contents |
|---|---|---|
| `MEDfl.NetManager` | Simulation | Networks, nodes (clients), datasets and the federated setup, stored in a local database. |
| `MEDfl.LearningManager` | Simulation | Models, strategies, the simulated server and clients, the training pipeline, hyperparameter optimization, SHAP, federated XGBoost. |
| `MEDfl.rw` | Real world | The real server (`server.py`), the client that runs on each site (`client.py`), the strategies, the holdout test and threshold optimization (`holdout.py`) and federated XGBoost (`rw/xgboost`). |

The server and all the clients of a real-world run must use the same MEDfl version. The agent installs the right version on each client.
