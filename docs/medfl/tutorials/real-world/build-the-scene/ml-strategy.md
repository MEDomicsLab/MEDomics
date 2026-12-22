---
description: Choose the target and the features, and how each site splits its data.
---

# ML Strategy

The ML Strategy node sets **what the sites learn from their data**: the column to predict, the feature columns, and how each site splits its `dataset.csv` into train, validation and test sets. It plays the role of the simulation's Dataset node.

Connect the **FL Network** node to the ML Strategy node, then the ML Strategy node to the [FL Strategy](fl-strategy.md) node.

{% hint style="warning" %}
**Validate the network first.** The node only knows the columns of the sites once the [FL Network](fl-network.md) is validated. Before that, its lists are empty.
{% endhint %}

<figure><img src="../../../.gitbook/assets/rw-ml-strategy-node.png" alt="The ML Strategy node settings"><figcaption><p>The ML Strategy node settings.</p></figcaption></figure>

## Target and features

| Setting | Description |
| --- | --- |
| **Target column** | The column to predict, with values 0 and 1. The list shows the columns shared by all the selected sites. A column named `label` is selected by default if the sites have one: check it. |
| **Select columns** | The feature columns. By default, **all the shared columns except the target**. Remove the columns that must not be used, such as identifiers or dates. |

{% hint style="info" %}
**With transfer learning**, the features come from the simulation model: the node shows *Transfer learning: the N features of the pretrained simulation model are used, in its order, and standardized with its scaler*, and your selection is ignored. A red message lists any feature of the model that a site does not have. See [Model](model.md#transfer-learning).
{% endhint %}

## Split mode

Each site splits its own `dataset.csv`. Choose how in the **Split mode** tabs:

### Global

Every site uses the same fractions:

| Setting | Description | Default |
| --- | --- | --- |
| **Test fraction** | Share of each site's rows kept as its **test set**. | 0.1 |
| **Validation fraction** | Share of each site's rows kept as its **validation set**. | 0.1 |

The rest of each site's rows is its **training set**. The test and validation fractions together must be below 1.

### Per Client

Each site gets its own settings. Pick a site in **Clients**, then set:

| Setting | Description |
| --- | --- |
| **Validation fraction** | Share of this site's rows kept for validation. |
| **Test fraction** | Share of this site's rows kept for testing. |
| **By test ids** | Instead of a test fraction, choose the **exact rows** of the test set by their identifier. |
| **ID column** | *(By test ids)* The identifier column, the same on every site. It is not used as a feature. |
| **Test IDs (comma separated)** | *(By test ids)* The identifiers of the test rows, for example `105, 212, 348`. |
| **Verify IDs** | *(By test ids)* Asks the site whether these identifiers exist in its data, and lists the missing ones. |

Use **Per Client** when the sites are very different in size, or when the test patients are fixed in advance by the study protocol.

## Locking the node

The lock icon at the top right of the node locks it: a locked node does not open when you click it, so its settings cannot be changed by mistake. Click the icon again to unlock it.

**Next:** [FL Strategy](fl-strategy.md).
