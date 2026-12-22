---
description: Build a real-world experiment by connecting nodes on the scene.
---

# 2. Build the scene

As in simulation, an experiment is built as a **scene**: a canvas where you place **nodes** and connect them. If you already know the [simulation scene](../../simulation/build-the-scene/README.md), you will feel at home: only the nodes change.

## The scene

<figure><img src="../../../.gitbook/assets/rw-empty-scene.png" alt="An empty real-world scene"><figcaption><p>An empty real-world scene, with its areas and its toolbar.</p></figcaption></figure>

The canvas has these areas:

* **Initialization** (green): the **Model** node.
* **FL Networks** (blue): the **FL Network** node.
* **Training** (yellow): the **ML Strategy** and **FL Strategy** nodes.

A node placed outside its area gets a red outline. This is only a reminder: it does not stop the run.

### Toolbar

| Where | Button | What it does |
| --- | --- | --- |
| Top left | <i class="fa-list">:list:</i> | Shows or hides the **Available Nodes** panel. |
| Top right | **Post-training options** | Steps that run after training. See [Post-training options](../3-post-training-options.md). |
| Top right | **Show results** | Opens the run window again, after a run has started. See [Run the experiment](../4-run-the-experiment.md). |
| Top right | <i class="fa-circle-play">:circle-play:</i> **Run** | Opens the run window. |
| Top right | <i class="fa-trash">:trash:</i> **Clear** | Removes every node, after a confirmation. |
| Top right | <i class="fa-floppy-disk">:floppy-disk:</i> **Save** | Saves the scene. |

## Adding and connecting nodes

1. Click <i class="fa-list">:list:</i> at the top left to open **Available Nodes**.
2. **Drag** a node onto the canvas.
3. **Click** the node to open its settings.
4. **Connect** two nodes by dragging from the output handle of one (right side) to the input handle of the next (left side).

Each node card has buttons to **duplicate** it and to **delete** it. A node with missing settings shows an orange <i class="fa-triangle-exclamation">:triangle-exclamation:</i> tag: hover over it to see what is missing.

### The order of the nodes

Nodes must be connected in this order:

```
Model → FL Network → ML Strategy → FL Strategy
```

| Node | What it sets | Connects to | Page |
| --- | --- | --- | --- |
| **Model** | The model to train. First node of the scene. | FL Network | [Model](model.md) |
| **FL Network** | The sites that take part. | ML Strategy | [FL Network](fl-network.md) |
| **ML Strategy** | The target, the features and how each site splits its data. | FL Strategy | [ML Strategy](ml-strategy.md) |
| **FL Strategy** | The federated server: rounds, minimum clients, aggregation. Last node. | — | [FL Strategy](fl-strategy.md) |

{% hint style="info" %}
**What about the Dataset and Optimize nodes?** There is no Dataset node in real-world mode: each site reads its own `dataset.csv`. There is no **Optimize** node either: search for good hyperparameters in [simulation](../../simulation/3-hyperparameter-optimization.md), then reuse them here.
{% endhint %}

## Configurations: comparing several setups

As in simulation, each path from a Model node to an FL Strategy node is a **configuration**. For example, two Model nodes (a neural network and an XGBoost), each followed by its own FL Network, ML Strategy and FL Strategy, give **two configurations**.

When you run the scene, the configurations run **one after another** on the sites. See [Run the experiment](../4-run-the-experiment.md).

{% hint style="info" %}
On real sites, each configuration takes time. For a first experiment, keep **one configuration**.
{% endhint %}

## Saving and opening a scene

**Save:** click <i class="fa-floppy-disk">:floppy-disk:</i>. The first time, enter a name. The app creates the folder `EXPERIMENTS/FL/Sceans/FL_RW_<name>_<date>/` and saves the scene in it as `<name>.rwfl`. The results and notebooks of the scene are saved in the same folder later. Next saves overwrite the same file.

A scene saves the nodes, their settings, their connections and the post-training options. It does **not** save the results: save them from the run window (see [Analyse the results](../5-analyse-the-results.md#saving-the-results)).

**Open:** in the **Explorer**, double-click the `.rwfl` file. It opens in Real world mode.

{% hint style="warning" %}
**After opening a saved scene, validate the network again.** The sites that are connected can change from one day to the next: open the [FL Network](fl-network.md) node and check the network before running.
{% endhint %}

**Next:** set the nodes, starting with the [Model](model.md).
