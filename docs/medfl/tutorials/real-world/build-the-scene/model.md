---
description: Choose and set the model the sites train.
---

# Model

The Model node defines the model trained by the sites. It is the **first node** of a real-world scene: place it in the **Initialization** area (green). Choose its type on the node:

* **Neural network** (default): a PyTorch model for binary classification.
* **XGBoost**: gradient-boosted trees.

## Neural network

First choose, with the transfer learning list, whether to start from a model trained in simulation:

* **Deactivate Transfer Learning**: the model starts from scratch.
* **Activate Transfer Learning**: the model starts from a model saved by a simulation. See [Transfer learning](#transfer-learning).

### MEDfl custom model

With transfer learning off, the node shows the settings of the **MEDfl custom model**:

<figure><img src="../../../.gitbook/assets/rw-model-node.png" alt="The Model node settings for a neural network"><figcaption><p>The Model node settings for a MEDfl custom model.</p></figcaption></figure>

| Setting | Description |
| --- | --- |
| **optimizer** | **Adam**, **SGD** or **RMSprop**. |
| **learning rate** | Learning rate of the optimizer, for example `0.001`. |
| **Local epochs** | Number of passes over its own data that each site makes in each round. 1 if empty. |

{% hint style="info" %}
**The network itself is fixed in real-world mode.** The sites train MEDfl's default network: two hidden layers of 64 and 32 neurons, with batch normalization. **Number of layers** and **Hidden size** are shown on the node but not used by a real-world run. To train a network of your own size, train it in simulation and start from it with [transfer learning](#transfer-learning).
{% endhint %}

You can fill the optimizer and the learning rate from a simulation [hyperparameter optimization](../../simulation/3-hyperparameter-optimization.md): pick its `.medflopt` file under **Optimization results files**.

### Transfer learning

With **Activate Transfer Learning**, the sites start from the weights of a neural network **trained in simulation**, instead of random weights. This is the natural path from simulation to the real world: prepare and train the model in simulation, then fine-tune it on the real sites.

| Setting | Description |
| --- | --- |
| **file** | A model saved by a simulation: a `.medflmodel` file from `EXPERIMENTS/FL/Models` (simulation **Post-training options → Save the final model**). |
| **optimizer** | **Adam**, **SGD** or **RMSprop**. |
| **learning rate** | Learning rate of the optimizer. Often smaller than for training from scratch, for example `0.001`. |
| **Threshold** | Decision threshold used for the metrics during training. Default 0.5. |
| **Local epochs** | Local training epochs of each site in each round. |

When you select the file, a blue message confirms what it contains, for example: *Simulation model: predicts "oym", 30 features, 2 × 64 hidden layers*.

The simulation model brings three things to the sites:

* **its network**: the same layers as in simulation;
* **its features, in its order**: the feature selection of the [ML Strategy node](ml-strategy.md) is ignored, and every site must have these columns;
* **its preprocessing**: each site fills its missing values and standardizes its features with the values saved in the simulation model, exactly like the simulation did.

{% hint style="warning" %}
**Only `.medflmodel` files are accepted** in real-world mode. A plain PyTorch file (`.pth`, `.pt`) does not record the order of the features nor the preprocessing, so the sites could not use it correctly. Save your simulation model with **Save the final model** to get a `.medflmodel` file.

Transfer learning also needs a recent MEDfl version on the coordinator and on every site.
{% endhint %}

## XGBoost

| Setting | Description | Default |
| --- | --- | --- |
| **xgb_mode** | How the trees of the sites are combined. `bagging`: the trees of all the sites are added to the global model at each round. | bagging |
| **xgb_eval_metric** | Metric used by XGBoost to evaluate the model: `auc`, `logloss`, `rmse`, `mae` or `mlogloss`. | auc |
| **xgb_local_num_boost_round** | Number of trees each site adds in each federated round. | 10 |
| **xgb_max_depth** | Maximum depth of each tree. | 6 |
| **xgb_eta** | Learning rate. | 0.1 |

XGBoost runs as binary classification. It handles missing values itself, and the features do not need to be scaled. Transfer learning does not apply to XGBoost.

**Next:** [FL Network](fl-network.md).
