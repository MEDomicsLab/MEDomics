---
description: What federated learning is, and how the MEDfl app puts it into practice.
---

# Federated learning in MEDfl

## Why federated learning?

Medical data is spread across many hospitals and research centres. Pooling it in one place is often impossible: privacy laws, ethics rules and institutional policies keep patient data inside each institution.

**Federated learning** solves this problem. Instead of bringing the data to the model, it **brings the model to the data**. Each site trains the model on its own data, and only the model updates leave the site. The patient data never moves.

## How it works

Federated learning connects one **server** and several **clients** (the sites). Training runs in **rounds**:

<figure><img src="../.gitbook/assets/fl-round.png" alt="One round of federated learning"><figcaption><p>One round of federated learning.</p></figcaption></figure>

1. **The server sends the current global model** to the clients.
2. **Each client trains the model on its own data** for a few local epochs.
3. **Each client sends back its model update**, not its data.
4. **The server aggregates the updates** into a new global model, following an **aggregation strategy** such as FedAvg (a weighted average of the updates).
5. The next round starts from the new global model.

After the last round, the global model has learned from the data of every site, without any site sharing its data.

{% hint style="info" %}
**What leaves a site?** Only model updates and summary numbers (metrics, SHAP values, dataset statistics). Never the rows of the dataset.
{% endhint %}

## The MEDfl approach

MEDfl structures federated learning research in three stages:

| Stage | Question it answers | In the MEDfl app |
| --- | --- | --- |
| **1. Conceptualization** | What do we want to predict, with which data and which sites? | Define the target, the features and the network. |
| **2. Simulation** | Does the idea work, and with which model and strategy? | Simulation scenes: each site is a CSV file on your computer. |
| **3. Real-world experimentation** | Does it work on the real sites? | Real-world scenes: each site is a real computer holding its data. |

Simulation lets you test many configurations quickly and at no risk. When a configuration works, you run it on the real sites. See [Simulation vs real world](simulation-vs-real-world.md).

## What MEDfl offers

### Building experiments

You build an experiment as a **scene**: a canvas where you connect **nodes** (dataset, network, model, strategy...). Each path through the nodes is a **configuration**, so one scene can compare several models or strategies in a single run.

### Models

* **Neural networks** (PyTorch): a MEDfl model with your own hyperparameters, or a pretrained model (**transfer learning**).
* **XGBoost**: gradient-boosted trees, trained in a federated way.

### Aggregation strategies

MEDfl uses the [Flower](https://flower.ai) framework and its strategies: **FedAvg**, **FedProx**, **FedMedian**, **FedAdam**, **FedAdagrad**, **FedAvgM**, **FedOpt**, **Bulyan**, **FaultTolerantFedAvg**, and the differentially private versions **DPFedAvgFixed** and **DPFedAvgAdaptive**.

### Privacy

* **Data stays on site:** only model updates are shared.
* **Differential privacy** (neural networks): adds calibrated noise during training, so the model cannot reveal information about one individual patient.
* **Private network** (real world): the server and the sites communicate over a private, encrypted **Tailscale** network, with no ports open to the internet.

### Before and after training

* **Hyperparameter optimization** with Optuna or a grid search, before the federated training.
* **Post-training options:** federated SHAP explanations, threshold optimization, a holdout test on unseen data, and saving the final model.

## Learn more

* [Simulation vs real world](simulation-vs-real-world.md): the two modes of the app.
* [Glossary](glossary.md): the terms used in this documentation.
* [Mortality Prediction PoC](../poc/README.md): a complete use case, from simulation to the real world.
