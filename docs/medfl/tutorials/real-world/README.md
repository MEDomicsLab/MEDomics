---
description: Build, run and analyse a federated learning experiment on real sites.
---

# Real world

In **Real world** mode, the MEDfl app trains a model across **real computers**: the sites. Each site keeps its data on its own computer. The app, on the coordinator's computer, runs the federated server: it sends the model to the sites, collects their updates and combines them. Only model updates and summary results travel over the network, never the patients' rows.

{% hint style="info" %}
New to the two modes? See [Simulation vs real world](../../concepts/simulation-vs-real-world.md). We recommend preparing your experiment in [Simulation](../simulation/README.md) first, then running it here.
{% endhint %}

## The workflow

A real-world experiment follows five steps. Each step has its own page:

| Step | What you do | Page |
| --- | --- | --- |
| **1** | Put the data on each site and check that the sites are ready. | [Prepare the sites](1-prepare-the-sites.md) |
| **2** | Build the experiment as a **scene**: connect the Model, FL Network, ML Strategy and FL Strategy nodes. | [Build the scene](build-the-scene/README.md) |
| **3** | *(Optional)* Choose what runs after training: SHAP, threshold optimization, holdout test, saving the model. | [Post-training options](3-post-training-options.md) |
| **4** | Start the server and follow the training on the sites. | [Run the experiment](4-run-the-experiment.md) |
| **5** | Read the results and save them. | [Analyse the results](5-analyse-the-results.md) |

<figure><img src="../../.gitbook/assets/rw-scene-overview.png" alt="A complete real-world scene"><figcaption><p>A complete real-world scene: Model → FL Network → ML Strategy → FL Strategy.</p></figcaption></figure>

## Before you start

Real-world mode needs a network of computers. Set it up once, with the setup guides:

* [ ] **The coordinator is ready:** the MEDfl app is installed and connected to the study's Tailscale network. See [Setting up the coordinator](../../coordinator-setup.md).
* [ ] **The sites are connected:** each site runs the MEDfl agent and has its data. See [Connecting client sites](../../real-world-client-setup.md).
* [ ] **The MEDfl app stays open** on the coordinator during the whole experiment: the sites connect to it.

{% hint style="info" %}
**The coordinator can also be a site.** One computer can run the MEDfl app and the server, and also host a site with its own data. One computer can also host several sites. This is fine for tests and demonstrations, but it does not give the separation of real hospitals.
{% endhint %}

## Opening Real world mode

In the sidebar, click the **MEDfl** icon, then the **Real world** icon (<i class="fa-globe">:globe:</i>). A new tab opens with an empty real-world scene.

You can also double-click the MEDfl icon, then click **Real-World FL** on the welcome page.

## Where the app stores your files

Everything is saved in the workspace of the coordinator:

| Folder | Content |
| --- | --- |
| `EXPERIMENTS/FL/Sceans/FL_RW_<name>_<date>/` | A saved scene: the scene file (`.rwfl`), its saved results (`.medflrw`, `.json`) and its generated notebooks (`notebooks/`) |
| `EXPERIMENTS/FL/Models/RealWorld/<model name>/` | Saved final models, with their `metadata.json` |

The data of the sites is **not** in the workspace: it stays in the `data` folder of each site, on its own computer. See [Prepare the sites](1-prepare-the-sites.md).
