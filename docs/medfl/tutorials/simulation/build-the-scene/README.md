---
description: Build a simulation experiment by connecting nodes on the scene.
---

# 2. Build the scene

An experiment is built as a **scene**: a canvas where you place **nodes** and connect them. Each node holds one part of the settings.

## The scene

<figure><img src="../../../.gitbook/assets/sim-empty-scene.png" alt="An empty simulation scene"><figcaption><p>An empty simulation scene, with its two areas and its toolbar.</p></figcaption></figure>

The canvas has two areas:

* **Initialization** (green): the **Dataset** and **Network** nodes.
* **Training** (blue): the **Model**, **Optimize** and **FL Strategy** nodes.

A node placed in the wrong area gets a red outline. This is only a reminder: it does not stop the run.

### Toolbar

| Where | Button | What it does |
| --- | --- | --- |
| Top left | <i class="fa-list">:list:</i> | Shows or hides the **Available Nodes** panel. |
| Top left | **See results** | Opens the results of the last run. Available after a run. See [Analyse the results](../6-analyse-the-results.md). |
| Top left | **Select a DB file** | Chooses the database file of the run. See [Run the experiment](../5-run-the-experiment.md). |
| Top right | **Post-training options** | Steps that run after training. See [Post-training options](../4-post-training-options.md). |
| Top right | <i class="fa-circle-play">:circle-play:</i> **Run** | Runs the scene. Disabled while a node shows a warning. |
| Top right | <i class="fa-trash">:trash:</i> **Clear** | Removes every node, after a confirmation. |
| Top right | <i class="fa-floppy-disk">:floppy-disk:</i> **Save** | Saves the scene. |

## Adding and connecting nodes

1. Click <i class="fa-list">:list:</i> at the top left to open **Available Nodes**.
2. **Drag** a node onto the canvas.
3. **Click** the node to open its settings. They close when the mouse leaves them.
4. **Connect** two nodes by dragging from the output handle of one (right side) to the input handle of the next (left side).

Each node card has buttons to **duplicate** it and to **delete** it. Click its name in the settings to rename it (15 characters at most).

A node with missing settings shows an orange <i class="fa-triangle-exclamation">:triangle-exclamation:</i> tag. Hover over it to see what is missing.

### The order of the nodes

Nodes must be connected in this order:

```
Dataset → Network → Model → (Optimize →) FL Strategy
```

| Node | Connects to | Page |
| --- | --- | --- |
| **Dataset** | Network | [Dataset and Network](dataset-and-network.md) |
| **Network** | Model | [Dataset and Network](dataset-and-network.md) |
| **Model** | FL Strategy, or Optimize | [Model](model.md) |
| **Optimize** *(optional)* | FL Strategy | [Hyperparameter optimization](../3-hyperparameter-optimization.md) |
| **FL Strategy** | — (last node) | [FL Strategy](fl-strategy.md) |

The app refuses connections that break this order, that already exist or that create a loop.

## Configurations: comparing several setups in one run

Each path from the Dataset node to an FL Strategy node is a **configuration**. When you click **Run**, every configuration is trained in turn, so one scene can compare several setups.

For example, one Network connected to two Model nodes (a neural network and an XGBoost), each connected to its own FL Strategy, gives **two configurations**:

```
                       ┌→ Model (neural network) → FL Strategy (FedAvg)
Dataset → Network ─────┤
                       └→ Model (XGBoost)        → FL Strategy (FedXgbBagging)
```

You can branch at any node: several Networks (different clients), several Models, or several FL Strategies for one model.

{% hint style="info" %}
An **XGBoost** Model node can be connected to only one FL Strategy node.
{% endhint %}

## Saving and opening a scene

**Save:** click <i class="fa-floppy-disk">:floppy-disk:</i>. The first time, enter a name (no `.`, `/` or `\`). The scene is saved as `EXPERIMENTS/FL/Sceans/<name>.fl`. Next saves overwrite the same file.

A scene saves the nodes, their settings, their connections and the post-training options. It does **not** save the results: save them separately (see [Analyse the results](../6-analyse-the-results.md#saving-the-results)).

**Open:** in the **Explorer**, double-click the `.fl` file. It opens in Simulation mode.

{% hint style="warning" %}
Open saved scenes from the **Explorer**. Do not use the Load button of the toolbar for `.fl` files.
{% endhint %}

**Next:** set the nodes, starting with [Dataset and Network](dataset-and-network.md).
