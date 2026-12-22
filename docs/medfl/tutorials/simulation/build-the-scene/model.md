---
description: Choose and set the model to train.
---

# Model

The Model node defines the model trained by the clients. Choose its type on the node:

* **Neural network** (default): a PyTorch model for binary classification.
* **XGBoost**: gradient-boosted trees.

## Neural network

First choose whether to start from a pretrained model, with the transfer learning list:

* **Deactivate Transfer Learning** (default): the model starts from scratch. Its settings are described below.
* **Activate Transfer Learning**: the model starts from a pretrained model file. See [Transfer learning](#transfer-learning).

### MEDfl custom model

With transfer learning off, the node shows the settings of the **MEDfl custom model**. MEDfl builds a fully connected network (MLP) from your settings.

<figure><img src="../../../.gitbook/assets/sim-model-node.png" alt="The Model node settings for a neural network"><figcaption><p>The Model node settings for a MEDfl custom model.</p></figcaption></figure>

| Setting | Description |
| --- | --- |
| **Model type** | **Binary classifier** (the only option). |
| **Number of layers** | Number of hidden layers. |
| **Hidden size** | Number of neurons in each hidden layer. |
| **optimizer** | **Adam**, **SGD** or **RMSprop**. |
| **learning rate** | Learning rate of the optimizer, for example `0.001`. |
| **Local epochs** | Number of passes over its own data that each client makes in each round. 1 if empty. |

**Fill the settings from an optimization:** under **Optimization results files**, pick a `.medflopt` file. The app fills Number of layers, Hidden size, optimizer and learning rate with the best values found. The list shows the files of `EXPERIMENTS/FL/Optimization`. See [Hyperparameter optimization](../3-hyperparameter-optimization.md).

### Transfer learning

With **Activate Transfer Learning**, the model starts from the weights of a pretrained model, instead of random weights.

| Setting | Description |
| --- | --- |
| **file** | The pretrained model, a `.pth` or `.pt` file containing a PyTorch `state_dict`. |
| **Number of layers**, **Hidden size** | Read from the file and filled automatically. A blue message confirms: *Architecture read from the file (N input features)*. |
| **optimizer** | **Adam**, **SGD** or **RMSprop**. |
| **learning rate** | Learning rate of the optimizer. Often smaller than for training from scratch. |
| **Local epochs** | Local training epochs of each client in each round. |

The pretrained model must:

* be saved as a `state_dict`: `torch.save(model.state_dict(), path)`, not `torch.save(model, path)`;
* have the same architecture as a MEDfl model (an MLP);
* expect **the same number of input features** as your dataset.

If one of these rules is not met, the app shows an error when you select the file or when you run.

## XGBoost

| Setting | Description |
| --- | --- |
| **xgb_local_num_boost_round** | Number of boosting rounds (trees) each client adds in each federated round. |

XGBoost runs as binary classification. Differential privacy does not apply to XGBoost.

Connect an XGBoost Model node to **exactly one** FL Strategy node, and choose an XGBoost strategy there, for example **FedXgbBagging**. See [FL Strategy](fl-strategy.md).

**Next:** [FL Strategy](fl-strategy.md), or [Hyperparameter optimization](../3-hyperparameter-optimization.md) to tune the model first.
