---
description: Set the federated server: rounds, client selection and aggregation.
---

# FL Strategy

The FL Strategy node is the **last node** of each configuration. It sets the **federated server** that runs on the coordinator: how many rounds it runs, how it selects the sites at each round, and how it **aggregates** their updates into the global model.

<figure><img src="../../../.gitbook/assets/rw-strategy-node.png" alt="The real-world FL Strategy node settings"><figcaption><p>The FL Strategy node settings.</p></figcaption></figure>

## Settings

| Setting | Description | Default |
| --- | --- | --- |
| **Server Address** | Where the server listens. Keep `0.0.0.0:8080`. | 0.0.0.0:8080 |
| **Number of Rounds** | Number of federated training rounds. | 10 |
| **Fraction Fit** | Share of the connected sites selected for training at each round, between 0 and 1. `1` = all sites. | 1 |
| **Fraction Evaluate** | Share of the connected sites selected for evaluation at each round, between 0 and 1. | 1 |
| **Min Fit Clients**, **Min Evaluate Clients**, **Min Available Clients** | Minimum numbers of sites for training, for evaluation, and to start. | 2 |
| **Strategy** | The aggregation strategy, by its name. | FedAvg |

{% hint style="info" %}
**The run waits for all the validated sites.** When you run, the app sets the three minimum numbers of sites to the number of sites validated in the [FL Network](fl-network.md) node: the training starts only when they are all connected, and each round uses them all. To run with fewer sites, validate the network again with only those sites.
{% endhint %}

## Aggregation strategies

**Strategy** is a text field: type the exact name of a [Flower](https://flower.ai) strategy. The most common ones:

| Strategy | When to use it |
| --- | --- |
| `FedAvg` | The standard choice: averages the site models, weighted by their number of rows. Start with it. |
| `FedProx` | Sites with very different data: limits how far each site moves from the global model. |
| `FedMedian` | Robustness to outlier sites: takes the median instead of the mean. |
| `FedAdam`, `FedAdagrad`, `FedYogi`, `FedAvgM` | Server-side optimizers or momentum: can converge faster. |

The name is case-sensitive: `FedAvg`, not `fedavg`. See the [Flower documentation](https://flower.ai/docs/framework/ref-api/flwr.server.strategy.html) for the full list. For more advice on choosing a strategy, see the simulation [FL Strategy](../../simulation/build-the-scene/fl-strategy.md#aggregation-algorithms) page.

{% hint style="info" %}
**For XGBoost**, the Strategy field is not used: the trees of the sites are combined as set by **xgb_mode** in the [Model](model.md#xgboost) node.
{% endhint %}

## The server port

The sites send their updates to the coordinator on port **8080**. The coordinator script opens this port to the sites (see [Setting up the coordinator](../../../coordinator-setup.md)).

{% hint style="warning" %}
**Each configuration uses its own port:** 8080 for the first configuration of the scene, 8081 for the second, and so on. The coordinator script opens only port 8080. If the coordinator has an active firewall, run **one configuration per scene**, or open the extra ports to the Tailscale network.
{% endhint %}

**Next:** [Post-training options](../3-post-training-options.md) (optional) or [Run the experiment](../4-run-the-experiment.md).
