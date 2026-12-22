---
description: Choose the master dataset and build the network of simulated clients.
---

# Dataset and Network

## Dataset node

The Dataset node selects the **master dataset**. It defines the columns and the target that every client must have.

<figure><img src="../../../.gitbook/assets/sim-dataset-node.png" alt="The Dataset node settings"><figcaption><p>The Dataset node settings.</p></figcaption></figure>

Click **Select MasterDataset** on the node, then set:

| Setting | Description | Default |
| --- | --- | --- |
| **files** | The master dataset (CSV). The list shows every CSV file of the workspace. | — |
| **target** | The target column. The app selects the **last column** by default: check it. | last column |
| **testFrac** | Share of each **Train node**'s rows kept as its **test set**. Between 0 and 1. | 0.15 |
| **validFrac** | Share of the remaining rows kept as its **validation set**. Between 0 and 1. | 0.2 |

The rest of each Train node's rows is its **training set**.

**Example:** with the defaults, a Train node with 1,000 rows keeps 150 rows for testing, 170 for validation (20 % of 850) and trains on 680 rows.

## Network node

The Network node holds the **simulated federated network**: one server and its clients. It has no settings of its own.

**Click the Network node** to open its sub-scene. Inside it:

* the toolbar shows only the Back button <i class="fa-delete-left">:delete-left:</i> and the **Available Nodes** panel;
* the panel offers two nodes: **Client** and **FL Server**.

Build the network like this:

```
Client 1 ─┐
Client 2 ─┼→ FL Server
Client 3 ─┘
```

1. Add one **Client** node per simulated site.
2. Add one **FL Server** node.
3. Connect **every Client** to the FL Server.
4. Click the Back button <i class="fa-delete-left">:delete-left:</i> at the top to return to the main scene.

<figure><img src="../../../.gitbook/assets/sim-network-subscene.png" alt="The Network sub-scene with three clients and a server"><figcaption><p>A network of three clients connected to the FL Server.</p></figcaption></figure>

{% hint style="info" %}
Deleting a Network node also deletes the clients and the server inside it.
{% endhint %}

### Client node

| Setting | Description |
| --- | --- |
| **Node's type** | **Train node**: trains the model and is tested on its test split. **Test Node**: does not train; the model is tested on all its rows. |
| **Node_Dataset** | The client's CSV file. Same columns as the master dataset. |
| **Node_Holdout** | *(Optional)* A holdout CSV for this client, used only by the **federated** holdout test. It must have the same columns and must not contain training rows. See [Post-training options](../4-post-training-options.md#3-holdout-test). |

The network needs at least one **Train node**.

### FL Server node

| Setting | Description |
| --- | --- |
| **Server rounds** | Number of federated training rounds. |
| **Differential privacy** | **Activate** or **Deactivate**. Applies to neural network models only. |

When differential privacy is **activated**, set:

| Setting | Description | Default |
| --- | --- | --- |
| **Epsilon ε** | Privacy budget of the whole training (all rounds). Lower ε = stronger privacy, more noise and lower accuracy. As a guide: 1–3 strong, 5–8 moderate, 10 or more weak. | 5 |
| **Delta δ** | Probability that the ε guarantee does not hold. Keep it well below 1 / (training rows of a client). | 1e-5 |
| **Max grad norm** | Each patient's gradient is clipped to this size before the noise is added. 0.5–2 is typical. | 1 |

The noise is computed from ε, δ, the number of rounds and the batch size: more rounds mean more noise at each round.

{% hint style="info" %}
To measure the cost of privacy, build two Networks, one with differential privacy and one without, and compare the two configurations. The [Mortality Prediction PoC](../../../poc/5-differential-privacy.md) shows an example.
{% endhint %}

**Next:** [Model](model.md).
