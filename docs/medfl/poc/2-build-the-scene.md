# 2. Building the Simulation Scene

### Purpose

In this step, you build the scene that trains the federated model. You will:

1. Load the **master dataset** and choose the target.
2. Build a **network** of one server and nine clients.
3. Add a **neural network** that starts from the pretrained model (**transfer learning**).
4. Choose the **FedAvg** aggregation strategy.
5. Turn on the **post-training options**: threshold optimization, holdout test and model saving.

### Building the scene

You have two options.

**I. Download the ready-made scene (recommended for a first try)**

{% hint style="success" %}
**To save you time:** a scene with all the settings of this page is available below. Import it, then check each node against the tables of this page.
{% endhint %}

{% file src="<add the scene file: medfl_poc_fedavg_tl.fl>" %}

1. Place the file in `EXPERIMENTS/FL/Sceans` of your workspace.
2. Open it from the simulation page.

{% hint style="danger" %}
**VERY CRITICAL:** file paths are saved inside the scene. After importing it, **re-select every file** (master dataset, the nine client datasets, the pretrained model and the holdout file) so that the paths point to **your** workspace. Otherwise the run will fail.
{% endhint %}

**II. Do you prefer building it from scratch? Here is how:**

Follow the steps below in order. The scene name used in this PoC is:

```
MEDfl_PoC_FedAvg_TL
```

---

### Step 1: Dataset node

The **Dataset** node holds the **master dataset**. MEDfl uses it to know the columns that every client must have and which column is the target.

1. Drag a **Dataset** node from **Available Nodes** into the scene.
2. Click **Select Dataset** and choose `DATA/MEDfl_PoC/Learning_mimic_clean3.csv`.
3. Set the node as follows:

| Setting | Value | Why |
| --- | --- | --- |
| **Target** | `deceased` | The column to predict (1 = deceased, 0 = survived). |
| **Test fraction** | `0.15` | Share of each training client's rows kept as its local test set. |
| **Validation fraction** | `0.2` | Share of the remaining rows kept as each client's validation set (used, among others, to choose the threshold). |

> 🖼️ **[IMAGE]** The Dataset node opened, with `Learning_mimic_clean3.csv` selected, target `deceased`, test fraction 0.15 and validation fraction 0.2.

{% hint style="info" %}
**Local splits vs holdout.** The test and validation fractions split the data **inside each client**. They are used during training. The **holdout** dataset is different: it is a separate population used only once, at the very end, to test the final model.
{% endhint %}

---

### Step 2: Network node (server and nine clients)

The **Network** node describes the federated network: one server and the clients.

1. Drag a **Network** node into the scene and connect the output of the **Dataset** node to it.
2. **Click the Network node** to open its sub-scene.

> 🖼️ **[IMAGE]** The main scene with the Dataset node connected to the Network node.

#### 2.1 Server node

In the Network sub-scene, add one **Server** node and set:

| Setting | Value |
| --- | --- |
| **Server rounds** | `10` |
| **Differential privacy** | `Deactivate` |

> 🖼️ **[IMAGE]** The Server node with Server rounds = 10 and Differential privacy = Deactivate.

{% hint style="info" %}
A **round** is one cycle of federated training: the server sends the current global model to the clients, each client trains it on its own data, sends back its updated weights, and the server combines them into a new global model. Ten rounds means ten such cycles.
{% endhint %}

#### 2.2 Client nodes

Add **nine Client** nodes, one per simulated hospital, and connect each of them to the Server node. Set each client as follows:

| Client | Node's type | Dataset |
| --- | --- | --- |
| Client 1 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_1.csv` |
| Client 2 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_2.csv` |
| Client 3 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_3.csv` |
| Client 4 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_4.csv` |
| Client 5 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_5.csv` |
| Client 6 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_6.csv` |
| Client 7 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_7.csv` |
| Client 8 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_8.csv` |
| Client 9 | `Train node` | `DATA/MEDfl_PoC/clients/mimic_simul_9.csv` |

Leave the **Holdout dataset** field of the clients **empty**: this PoC uses a *centralized* holdout test, set later in the post-training options.

> 🖼️ **[IMAGE]** One Client node opened: Node's type = Train node, Dataset = `mimic_simul_1.csv`, Holdout dataset empty.

> 🖼️ **[IMAGE]** The complete Network sub-scene: one Server node connected to the nine Client nodes.

{% hint style="success" %}
**Tip:** configure the first Client node, then duplicate it and change only the dataset. Use **View Dataset** on a client to quickly check that you picked the right file.
{% endhint %}

When the network is complete, go back to the main scene.

---

### Step 3: Model node (neural network with transfer learning)

This is the heart of the PoC: the federated model starts from the pretrained centralized model instead of random weights.

1. Drag a **Model** node into the scene and connect the **Network** node to it.
2. In the node, choose **Neural network**.
3. Choose **Activate Transfer Learning**.
4. In the **file** field, select `DATA/MEDfl_PoC/models/nn_deceased_pretrained.pth`.

MEDfl reads the architecture directly from the file. A message *"Architecture read from the file (… input features)"* appears, and **Number of layers** and **Hidden size** are filled in and locked.

5. Set the remaining fields:

| Setting | Value | Notes |
| --- | --- | --- |
| **file** | `nn_deceased_pretrained.pth` | The pretrained model (PyTorch `state_dict`). |
| **Number of layers** | `2` | Filled in from the file. |
| **Hidden size** | `64` | Filled in from the file. |
| **optimizer** | `SGD` | |
| **learning rate** | `0.001` | |
| **Threshold** | `0.5` | Replaced by the optimized threshold in the holdout test (see Step 5). |
| **Local epochs** | `10` | Epochs each client trains per round. |

> 🖼️ **[IMAGE]** The Model node set to Neural network and Activate Transfer Learning, with the `.pth` file selected, the blue "Architecture read from the file" message, and all the values of the table.

{% hint style="warning" %}
**The number of input features must match.** The pretrained model expects exactly the feature columns of the PoC datasets. If you see an error saying the file could not be read, or a size mismatch during the run, check that you used the PoC datasets without adding or removing columns.
{% endhint %}

{% hint style="info" %}
**What happens with transfer learning?** At round 1, the server sends the pretrained weights to the nine clients instead of random weights. The clients then *fine-tune* the model on MIMIC P2. Because the model already knows a lot about mortality prediction from MIMIC P1, federated training starts from a much better point.
{% endhint %}

---

### Step 4: FL Strategy node (FedAvg)

The **FL Strategy** node decides how the server combines the clients' updates and how many clients take part in each round.

1. Drag an **FL Strategy** node into the scene and connect the **Model** node to it.
2. Set it as follows:

| Setting | Value | Meaning |
| --- | --- | --- |
| **Aggregation algorithm** | `FedAvg` | Weighted average of the clients' weights. |
| **Training fraction** | `1` | All clients train at every round. |
| **Evaluation fraction** | `1` | All clients evaluate at every round. |
| **Minimal used clients for training** | `9` | |
| **Minimal used clients for evaluation** | `9` | |
| **Minimal available clients** | `9` | A round starts only when the nine clients are available. |
| **Client resources** | `Use only CPU` | The reference results were obtained on CPU. |

> 🖼️ **[IMAGE]** The FL Strategy node with FedAvg selected and the values of the table.

{% hint style="info" %}
**FedAvg** (Federated Averaging) is the reference aggregation algorithm of federated learning. After each round, the server averages the clients' model weights, each client counting in proportion to its number of training samples. Larger hospitals therefore weigh more in the global model.
{% endhint %}

Your scene should now look like this:

> 🖼️ **[IMAGE]** The complete main scene: Dataset → Network → Model → FL Strategy, all nodes without warning icons.

---

### Step 5: Post-training options

Post-training options are steps that run **after** federated training. Click **Post-training options** (top right of the scene) and set them as follows.

> 🖼️ **[IMAGE]** The Post-training options panel open, with Threshold optimization, Holdout test and Save the final model turned on, and Federated SHAP turned off.

#### Threshold optimization: **ON**

| Setting | Value |
| --- | --- |
| **Criterion** | `Youden's J` |

MEDfl chooses the decision threshold that maximizes Youden's J on the learning set of the training clients (never on the holdout):

$$
J(t) = \text{Sensitivity}(t) + \text{Specificity}(t) - 1
$$

{% hint style="info" %}
**Why not keep 0.5?** With only 17.8% deceased patients, the model's predicted probabilities are mostly low. At a threshold of 0.5, it would miss many deceased patients (low sensitivity). Youden's J picks the threshold that best balances sensitivity and specificity.
{% endhint %}

#### Holdout test: **ON**

| Setting | Value |
| --- | --- |
| **Where is the model tested?** | `Centralized: server-side test only` |
| **file** | `DATA/holdout/Holdout_mimic_clean3.csv` |

Because threshold optimization is on, a message confirms that *"The holdout test uses the optimized threshold"*.

> 🖼️ **[IMAGE]** The Holdout test section: Centralized mode selected, `Holdout_mimic_clean3.csv` selected, and the info message about the optimized threshold.

{% hint style="warning" %}
If the holdout file does not appear in the list, check that it is in `DATA/holdout`. MEDfl only offers holdout files from that folder.
{% endhint %}

#### Save the final model: **ON**

| Setting | Value |
| --- | --- |
| **Model name** | `poc_fedavg_tl` |

The final global model is saved in `EXPERIMENTS/FL/Models` as a `.medflmodel` file, with its features, target, threshold and training settings.

#### Federated SHAP: **OFF** (optional)

You can turn it on to see which features drive the model's predictions, but it makes the run longer and is not part of the reference results.

---

### Step 6: Save the scene

Click **Save scene**. The scene is saved in `EXPERIMENTS/FL/Sceans` as `MEDfl_PoC_FedAvg_TL.fl`. You will reuse it for the [differential privacy page](5-differential-privacy.md).

### Summary of the settings

Here is the full configuration of the experiment in one table:

| Component | Setting |
| --- | --- |
| Master dataset | `Learning_mimic_clean3.csv` |
| Target | `deceased` |
| Clients | 9 (`mimic_simul_1.csv` to `mimic_simul_9.csv`), all *Train node* |
| Test / validation fraction | 0.15 / 0.20 |
| Federated rounds | 10 |
| Model | Neural network, 2 layers, hidden size 64 |
| Initialization | Transfer learning from `nn_deceased_pretrained.pth` |
| Optimizer / learning rate | SGD / 0.001 |
| Local epochs | 10 |
| Aggregation | FedAvg, 100% of clients (9/9) for training and evaluation |
| Differential privacy | Off |
| Resources | CPU only |
| Threshold | Optimized with Youden's J |
| Holdout test | Centralized, `Holdout_mimic_clean3.csv` |

*The scene is ready. Time to train* :fire:*!*

{% content-ref url="3-run-the-experiment.md" %}
[3. Running the Experiment](3-run-the-experiment.md)
{% endcontent-ref %}
