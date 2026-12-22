---
description: Build, run and analyse a federated learning experiment on your own computer.
---

# Simulation

In **Simulation** mode, the MEDfl app simulates a federated network on your computer: each client (site) is a CSV file. Use it to test an idea, compare models and strategies, and tune your experiment before running it on real sites.

{% hint style="info" %}
New to the two modes? See [Simulation vs real world](../../concepts/simulation-vs-real-world.md).
{% endhint %}

## The workflow

A simulation follows six steps. Each step has its own page:

| Step | What you do | Page |
| --- | --- | --- |
| **1** | Prepare a master dataset and one CSV file per client. | [Prepare your data](1-prepare-your-data.md) |
| **2** | Build the experiment as a **scene**: connect the Dataset, Network, Model and FL Strategy nodes. | [Build the scene](build-the-scene/README.md) |
| **3** | *(Optional)* Search for the best hyperparameters of the model. | [Hyperparameter optimization](3-hyperparameter-optimization.md) |
| **4** | *(Optional)* Choose what runs after training: SHAP, threshold optimization, holdout test, saving the model. | [Post-training options](4-post-training-options.md) |
| **5** | Choose the database file and run every configuration of the scene. | [Run the experiment](5-run-the-experiment.md) |
| **6** | Read the results, compare the configurations and save them. | [Analyse the results](6-analyse-the-results.md) |

<figure><img src="../../.gitbook/assets/sim-scene-overview.png" alt="A complete simulation scene"><figcaption><p>A complete simulation scene: Dataset → Network → Model → FL Strategy.</p></figcaption></figure>

## Before you start

* [ ] The MEDfl app is installed and **Settings** shows the server, MongoDB and Python as ready. See [Installation](../../installation.md).
* [ ] A **workspace** is set. See [Interface overview](../../interface-overview.md).
* [ ] Your data is in **CSV** files, with numeric features and a **binary (0/1) target**.

## Opening Simulation mode

In the sidebar, click the **MEDfl** icon, then the **Simulation** icon (<i class="fa-desktop">:desktop:</i>). The tab **MEDfl: Simulation** opens with an empty scene.

You can also double-click the MEDfl icon, then click **Start Simulation** on the welcome page.

## Where the app stores your files

Everything is saved in your workspace:

| Folder | Content |
| --- | --- |
| `EXPERIMENTS/FL/Sceans` | Saved scenes (`.fl`) |
| `EXPERIMENTS/FL/DB` | Database files of the runs (`.db`) |
| `EXPERIMENTS/FL/Optimization` | Hyperparameter optimization results (`.medflopt`, `.json`) |
| `EXPERIMENTS/FL/Results` | Saved experiment results (`.medflres`, `.json`) |
| `EXPERIMENTS/FL/Models` | Saved final models (`.medflmodel`) |
| `DATA/holdout` | Holdout files for the centralized holdout test (`.csv`) |

The app creates these folders when it needs them.
