# Mortality Prediction PoC

This proof of concept (PoC) walks you through a complete federated learning experiment in MEDfl, from an empty workspace to a model tested on patients it has never seen. You will train a neural network across **nine simulated hospitals**, starting from a **pretrained centralized model** (transfer learning), and compare your results with the reference experiments of the MEDfl team.

{% hint style="info" %}
**Before you start:** this PoC assumes MEDomicsLab is installed and that the MEDfl module opens correctly. If something goes wrong during the PoC, check the [troubleshooting page](<add link>) first.
{% endhint %}

{% hint style="success" %}
**Prefer watching to reading?** A video version of this PoC is available here: <add the video link here>
{% endhint %}

> 🖼️ **[IMAGE]** A banner/overview figure: on the left, a "central" database icon labelled *MIMIC P1 → pretrained model*; an arrow carrying the model to a server icon; the server connected to nine hospital icons labelled *Client 1 … Client 9 (MIMIC P2)*; on the right, a separate *Holdout* database icon used for the final test.

## Goal of the PoC

By the end of this PoC, you will know how to:

* Prepare a MEDfl workspace with the data of several clients.
* Build a **simulation scene**: a master dataset, a network of nine clients, a neural network model and an aggregation strategy.
* Start federated training from a **pretrained model** (transfer learning).
* Choose the decision threshold automatically with **Youden's J**.
* Test the final model on an **independent holdout dataset**.
* Read the MEDfl results and compare them with centralized and federated reference models.
* *(Optional)* Add **differential privacy** and measure what it costs in performance.
* *(Optional)* Run the same experiment on **real computers** connected through Tailscale.

## Predictive modeling objective

The task is **in-hospital mortality prediction**: a binary classification where the model predicts whether a patient will die during the hospital stay (target column `deceased`, 1 = deceased, 0 = survived).

The PoC answers one main question:

> **Can a federated model, trained on data that never leaves the hospitals, perform as well as a model trained on centralized data?**

and a second one that explains *how* we get there:

> **Does starting the federated training from a pretrained centralized model (transfer learning) help?**

## Why transfer learning in federated learning?

In a real study, a research team often already has a model trained on data it holds locally (for example, its own hospital's data). Federated learning then lets the team **improve that model with data from other hospitals**, without those hospitals ever sending their patients' records.

Instead of starting the federated training from random weights, MEDfl can **load the pretrained model as the starting point** of the global model. Each round of federated training then fine-tunes that model on the clients' data.

{% hint style="info" %}
**In this PoC, the centralized training is already done for you.** We provide the pretrained neural network (`nn_deceased_pretrained.pth`), trained on the first partition of the data (MIMIC P1). You only run the federated part.
{% endhint %}

## About the dataset

The data comes from **MIMIC**, a large, de-identified database of patients admitted to intensive care units. The MEDfl team prepared a clean learning dataset and an independent holdout dataset from it.

The learning dataset is divided into two partitions:

| Partition | Used for | In this PoC |
| --- | --- | --- |
| **MIMIC P1** | Training the centralized model | Already done: you receive the pretrained model |
| **MIMIC P2** | Federated training, split across 9 clients | `mimic_simul_1.csv` to `mimic_simul_9.csv` |
| **Holdout** | Final test of every model, never used for training | `Holdout_mimic_clean3.csv` |

Key numbers:

| | |
| --- | --- |
| Federated training population (MIMIC P2) | **6,508 patients** across **9 clients** |
| Holdout population | **3,255 patients** |
| Mortality prevalence in the holdout | **17.8%** |
| Prediction target | `deceased` (binary) |

{% hint style="warning" %}
**The classes are imbalanced.** Fewer than 1 patient in 5 is deceased. A model that predicts "survived" for everyone would already reach about 82% accuracy, so **accuracy alone is misleading** here. This is why the PoC uses the **AUC** as the main metric and optimizes the decision threshold.
{% endhint %}

{% hint style="warning" %}
**Data origin and terms of use:** MIMIC is distributed by PhysioNet under a data use agreement. <add the citation of the MIMIC version used and the conditions under which the PoC files can be downloaded and used>
{% endhint %}

## Downloading the data

{% hint style="warning" %}
Might sound obvious, but you need an internet connection to download the PoC files!
{% endhint %}

1. Download the PoC archive: <add the download link> (`MEDfl_PoC_MIMIC.zip`).
2. Open MEDomicsLab and select (or create) a **workspace folder**.
3. Extract the archive into the `DATA` folder of your workspace.

> 🖼️ **[IMAGE]** The MEDomicsLab start screen with the workspace selection, showing where to click to choose a workspace folder.

### Exploring the downloaded content

After extraction, your workspace should look like this:

```
<your workspace>/
├── DATA/
│   ├── MEDfl_PoC/
│   │   ├── Learning_mimic_clean3.csv      ← master dataset (defines the columns)
│   │   ├── clients/
│   │   │   ├── mimic_simul_1.csv          ← client 1 (part of MIMIC P2)
│   │   │   ├── ...
│   │   │   └── mimic_simul_9.csv          ← client 9
│   │   └── models/
│   │       └── nn_deceased_pretrained.pth ← pretrained centralized model
│   └── holdout/
│       └── Holdout_mimic_clean3.csv       ← independent holdout dataset
└── EXPERIMENTS/
```

> 🖼️ **[IMAGE]** The MEDomicsLab workspace panel (left sidebar) with the `DATA/MEDfl_PoC` and `DATA/holdout` folders expanded.

**`Learning_mimic_clean3.csv`**: the master dataset. MEDfl uses it to know which columns every client must have and which column is the target. It is not split between the clients.

**`clients/mimic_simul_k.csv`**: the data of client *k*. Together, the nine files form MIMIC P2. Each file has the same columns as the master dataset.

**`models/nn_deceased_pretrained.pth`**: the neural network trained centrally on MIMIC P1. It is a PyTorch `state_dict`, the format MEDfl expects for transfer learning.

**`holdout/Holdout_mimic_clean3.csv`**: the independent test set. MEDfl only lists holdout files placed in `DATA/holdout`, so they can never be mixed up with training files.

{% hint style="danger" %}
**Keep the holdout file in `DATA/holdout`.** MEDfl looks for centralized holdout files only in that folder. If you move it, you will not be able to select it in the post-training options.
{% endhint %}

*YOU ARE NOW READY FOR THE REAL STUFF* :fire:*!*

{% stepper %}
{% step %}
### [1. Workspace and MEDfl Setup](1-workspace-and-setup.md)

Open the MEDfl module in simulation mode and check the settings before building anything.
{% endstep %}

{% step %}
### [2. Building the Simulation Scene](2-build-the-scene.md)

Create the scene node by node: master dataset, network of nine clients, neural network with transfer learning, FedAvg strategy and post-training options.
{% endstep %}

{% step %}
### [3. Running the Experiment](3-run-the-experiment.md)

Launch the federated training, follow its progress and read the results window.
{% endstep %}

{% step %}
### [4. Results Analysis & Discussion](4-results-analysis.md)

Compare your model with the reference centralized and federated models, and see what the statistical analysis tells us about transfer learning.
{% endstep %}

{% step %}
### [5. Differential Privacy (Optional)](5-differential-privacy.md)

Add differential privacy to the same experiment and measure the privacy–performance trade-off.
{% endstep %}

{% step %}
### [6. Real-World Deployment (Optional)](6-real-world.md)

Run the same model on real computers connected through a private Tailscale network.
{% endstep %}
{% endstepper %}
