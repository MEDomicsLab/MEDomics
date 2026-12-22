---
description: Choose how the server runs training and combines the client updates.
---

# FL Strategy

The FL Strategy node is the **last node** of each configuration. It sets how the server selects the clients at each round and how it **aggregates** their updates into the global model.

<figure><img src="../../../.gitbook/assets/sim-strategy-node.png" alt="The FL Strategy node settings"><figcaption><p>The FL Strategy node settings.</p></figcaption></figure>

## Settings

| Setting | Description |
| --- | --- |
| **Aggregation algorithm** | How the server combines the client updates. Shown only when the linked Model node is a **neural network**. See below. |
| **Training fraction** | Share of the available clients selected for training at each round, between 0 and 1. `1` = all clients. |
| **Evaluation fraction** | Share of the available clients selected for evaluation at each round, between 0 and 1. |
| **Minimal used clients for training** | A round trains on at least this many clients. |
| **Minimal used clients for evaluation** | A round evaluates on at least this many clients. |
| **Minimal available clients** | Training starts only when this many clients are available. |
| **clientRessources** | **Use GPU** or **Use only CPU**. The GPU is used only if one with CUDA is available. |

{% hint style="warning" %}
The minimum numbers of clients cannot be greater than the number of clients in the Network. For a first test, set the fractions to `1` and the three minimums to the number of **Train nodes**.
{% endhint %}

## Aggregation algorithms

{% hint style="info" %}
The **Aggregation algorithm** field appears only when a **neural network** Model node is connected to the FL Strategy node. With an **XGBoost** model the field is hidden: XGBoost always combines the client trees with bagging (the **xgb_mode** setting of the Model node).
{% endhint %}

For neural networks, MEDfl uses the strategies of the [Flower](https://flower.ai) framework. The most common ones:

| Algorithm | When to use it |
| --- | --- |
| **FedAvg** | The standard choice: averages the client models, weighted by their number of rows. Start with it. |
| **FedProx** | Clients with very different data: limits how far each client moves from the global model. |
| **FedMedian** | Robustness to outlier clients: takes the median instead of the mean. |
| **FedTrimmedAvg**, **Krum**, **Bulyan** | Robustness to faulty or malicious clients. |
| **FedAdam**, **FedAdagrad**, **FedYogi**, **FedOpt**, **FedAvgM** | Server-side optimizers or momentum: can converge faster. |
| **QFedAvg** | Fairer performance across clients. |
| **FaultTolerantFedAvg** | Tolerates clients that fail during a round. |
| **DPFedAvgFixed**, **DPFedAvgAdaptive** | FedAvg with differential privacy applied on the server. |

The list also contains **FedAvgAndroid** and the XGBoost strategies **FedXgbBagging**, **FedXgbCyclic** and **FedXgbNnAvg**, which are not meant for neural networks. See the [Flower documentation](https://flower.ai/docs/framework/ref-api/flwr.server.strategy.html) for the details of each strategy.

{% hint style="info" %}
To compare strategies, connect one neural network Model node to several FL Strategy nodes: each becomes its own configuration. An XGBoost Model node can be linked to only one FL Strategy node.
{% endhint %}

**Next:** [Hyperparameter optimization](../3-hyperparameter-optimization.md) (optional) or [Post-training options](../4-post-training-options.md).
