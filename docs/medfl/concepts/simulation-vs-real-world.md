---
description: The two modes of the MEDfl app, and when to use each one.
---

# Simulation vs real world

The MEDfl app has two modes. They build experiments the same way, with scenes and nodes, but the clients are not the same.

| | **Simulation** | **Real world** |
| --- | --- | --- |
| **Where the clients are** | On your computer. Each client is a CSV file. | On real computers, one or more per site. Each site holds its own data. |
| **Who sees the data** | You: all the data is on your computer. | Only each site. The data never leaves it. |
| **Network** | None: everything runs locally. | A private Tailscale network between the coordinator and the sites. |
| **Setup** | None beyond the app. | The coordinator and each site are set up once. |
| **Speed** | Fast: run many configurations in a row. | Slower: depends on the sites and the network. |
| **Typical use** | Prepare, compare and tune experiments. | Train on data that cannot leave its site. |

## Simulation

In simulation, the app **simulates a federated network on your computer**. You split a dataset into several CSV files, one per client, to mimic how the data is spread across sites.

Use simulation to:

* check that the idea works before involving the sites;
* compare models, hyperparameters and aggregation strategies;
* measure the effect of differential privacy;
* study how an uneven spread of data across sites affects the model.

{% hint style="info" %}
Simulation needs access to all the data, so it is usually run on public, synthetic or already-shared data, and the real-world run is done on the private data of each site.
{% endhint %}

Learn more: [Tutorials → Simulation](../tutorials/simulation/README.md).

## Real world

In the real world, the clients are **real computers at each site**. There are two roles:

* **The coordinator** runs the MEDfl app and acts as the federated server. It builds the experiments, starts them and collects the results.
* **The site operators** prepare one computer per site with its data. That computer runs a small **client** (agent) in the background. **It does not need the MEDfl app.**

The coordinator and the sites are connected by a private **Tailscale** network. Each site trains the model on its own `dataset.csv` and sends back only model updates and summary results.

<figure><img src="../.gitbook/assets/real-world-architecture.png" alt="Coordinator and sites connected by a Tailscale network"><figcaption><p>The coordinator and the sites, connected by the study's Tailscale network.</p></figcaption></figure>

Learn more:

* [Setting up the coordinator](../coordinator-setup.md)
* [Connecting client sites](../real-world-client-setup.md)
* [Tutorials → Real world](../tutorials/real-world/README.md)

## From simulation to the real world

The recommended path is:

1. **Simulate** the study with data that has the same columns as the real sites.
2. **Choose** the best configuration: model, hyperparameters, strategy, privacy settings.
3. **Rebuild** that configuration in a real-world scene and run it on the sites.

You can also **reuse a model trained in simulation**: save it with **Save the final model** (a `.medflmodel` file), then load it in the real-world Model node to start from it (transfer learning).

The [Mortality Prediction PoC](../poc/README.md) follows this whole path.
