# 1. Workspace and MEDfl Setup

### Purpose

Before building the experiment, make sure that MEDfl is running, that your files are visible in the workspace, and that the settings are the ones used for the reference results. This takes about five minutes and saves a lot of debugging later.

### Step 1: Open the Federated Learning module

1. In MEDomicsLab, open the workspace where you extracted the PoC files (see the [PoC overview](README.md#downloading-the-data)).
2. On the home page, click the **Federated Learning module (MEDfl)** icon.
3. Choose **Simulation mode**.

> 🖼️ **[IMAGE]** The MEDomicsLab home page with the MEDfl icon highlighted.

> 🖼️ **[IMAGE]** The mode selection window with the **Simulation mode** and **Real-world mode** options; Simulation mode highlighted.

{% hint style="info" %}
**Simulation mode** runs the whole federated network on your computer: each client is a CSV file and MEDfl simulates the server and the nine clients. It is the best way to prepare and compare experiments before running them on real sites. You will use **real-world mode** only in the optional [last page](6-real-world.md).
{% endhint %}

### Step 2: Check the MEDfl settings

Open the **Settings** page (top tabs) and check the following:

| Setting | What to check |
| --- | --- |
| **MEDfl server status** | The server is running (green). |
| **Python environment** | The path points to the Python environment installed by MEDomicsLab. |
| **Random seed** | Note its value. Different seeds give slightly different results. |

> 🖼️ **[IMAGE]** The Settings page with the MEDfl server status, the Python environment path and the random seed field highlighted.

{% hint style="warning" %}
**Your numbers will not match ours to the last decimal.** Neural network training involves randomness (initial shuffling, client sampling, data splits). Expect results **close** to the reference values given in this PoC (typically within ±0.01 AUC), not identical.
{% endhint %}

### Step 3: Check that your files are visible

Go back to the simulation page and open the **Workspace** section. You should see:

* `DATA/MEDfl_PoC/Learning_mimic_clean3.csv`
* the nine files in `DATA/MEDfl_PoC/clients/`
* `DATA/MEDfl_PoC/models/nn_deceased_pretrained.pth`
* `DATA/holdout/Holdout_mimic_clean3.csv`

> 🖼️ **[IMAGE]** The simulation page Workspace section with the PoC files listed.

If a file is missing, check that you extracted the archive into the `DATA` folder of the **current** workspace, then reload the workspace.

### Step 4: Get to know the simulation page

The simulation page is where you build the experiment. It has these areas:

| Area | What it is for |
| --- | --- |
| **Available Nodes** (left) | The nodes you drag into the scene: **Dataset**, **Network**, **Model**, **Optimize**, **FL Strategy**. |
| **The Scene** (centre) | The canvas where you place and connect the nodes. |
| **Actions** (top right) | **Run**, **Save scene**, **Post-training options** and the results. |

> 🖼️ **[IMAGE]** An empty simulation scene, with the three areas (Available Nodes, Scene, Actions) outlined and labelled.

An experiment is built as a **chain of nodes**. In this PoC, the chain is:

```
Dataset  →  Network  →  Model  →  FL Strategy
```

Every path through the nodes is one **configuration**. This PoC uses a single path, so a single configuration.

*Everything is in place: let's build the scene* :rocket:*!*

{% content-ref url="2-build-the-scene.md" %}
[2. Building the Simulation Scene](2-build-the-scene.md)
{% endcontent-ref %}
