# 1. Simulation mode

### Purpose

In **simulation mode**, MEDfl runs the whole federated network on your computer: the server and the two clients. Each client is simply a CSV file. It is the easiest way to discover MEDfl, and the best place to prepare an experiment before running it on real sites.

You will build this scene:

```
Dataset  →  Network (server + 2 clients)  →  Model (XGBoost)  →  FL Strategy
```

and turn on the four post-training options.

> **Time needed:** about 15 minutes to build the scene, plus a few minutes of training.

---

### Step 1: Open simulation mode

In the sidebar, click the **MEDfl** icon, then the **Simulation** icon. The tab **MEDfl: Simulation** opens with an empty scene.

> 🖼️ **[IMAGE]** An empty simulation scene, with the Available Nodes panel on the left and the action buttons at the top right.

You drag nodes from the **Available Nodes** panel into the scene, then connect them. For a tour of this page, see [Simulation tutorial](../tutorials/simulation/README.md).

---

### Step 2: Dataset node

Drag a **Dataset** node into the scene, click **Select MasterDataset**, and set:

| Setting | Value |
| --- | --- |
| **files** | `DATA/getting_started_poc/client_1_train.csv` |
| **target** | `oym` |
| **testFrac** | `0.15` |
| **validFrac** | `0.2` |

> 🖼️ **[IMAGE]** The Dataset node with `client_1_train.csv` selected and target `oym`.

{% hint style="info" %}
The **master dataset** only tells MEDfl which columns every client has and which one is the target. Here we reuse Client 1's training file, since both clients have the same columns. More details: [Dataset node](../tutorials/simulation/build-the-scene/dataset-and-network.md#dataset-node).
{% endhint %}

---

### Step 3: Network node (one server, two clients)

1. Drag a **Network** node into the scene and connect the **Dataset** node to it.
2. **Click the Network node** to open its sub-scene.
3. Add one **FL Server** node and two **Client** nodes, and connect each client to the server:

```
Client 1 ─┐
          ├→ FL Server
Client 2 ─┘
```

Set the nodes as follows:

| Node | Setting | Value |
| --- | --- | --- |
| **FL Server** | Server rounds | `5` |
| | Differential privacy | `Deactivate` |
| **Client 1** | Node's type | `Train node` |
| | Node_Dataset | `DATA/getting_started_poc/client_1_train.csv` |
| | Node_Holdout | `DATA/getting_started_poc/client_1_holdout.csv` |
| **Client 2** | Node's type | `Train node` |
| | Node_Dataset | `DATA/getting_started_poc/client_2_train.csv` |
| | Node_Holdout | `DATA/getting_started_poc/client_2_holdout.csv` |

4. Click the Back button at the top to return to the main scene.

> 🖼️ **[IMAGE]** The Network sub-scene: two Client nodes connected to the FL Server node, with Client 1 opened and its dataset and holdout selected.

{% hint style="info" %}
Each client has its **own holdout file**. It is never used for training: at the end, each client tests the final model on it, and only the results are sent to the server, as in a real study. More details: [Network node](../tutorials/simulation/build-the-scene/dataset-and-network.md#network-node).
{% endhint %}

---

### Step 4: Model node (XGBoost)

Drag a **Model** node into the scene, connect the **Network** node to it, choose **XGBoost**, and set:

| Setting | Value |
| --- | --- |
| **xgb_mode** | `bagging` |
| **xgb_eval_metric** | `auc` |
| **xgb_local_num_boost_round** | `10` |
| **xgb_max_depth** | `6` |
| **xgb_eta** | `0.1` |

> 🖼️ **[IMAGE]** The Model node set to XGBoost with the values of the table.

{% hint style="info" %}
At each round, each client adds **10 trees** to the model, trained on its own data. With **bagging**, the server gathers the trees of both clients into one global model. More details: [Model node](../tutorials/simulation/build-the-scene/model.md#xgboost).
{% endhint %}

---

### Step 5: FL Strategy node

Drag an **FL Strategy** node into the scene, connect the **Model** node to it, and set:

| Setting | Value |
| --- | --- |
| **Training fraction** | `1` |
| **Evaluation fraction** | `1` |
| **Minimal used clients for training** | `2` |
| **Minimal used clients for evaluation** | `2` |
| **Minimal available clients** | `2` |
| **clientRessources** | `Use only CPU` |

There is no **Aggregation algorithm** to choose: the node shows it only for neural network models. XGBoost always combines the client trees with bagging.

The scene is complete:

> 🖼️ **[IMAGE]** The complete scene: Dataset → Network → Model → FL Strategy, with no warning icons.

More details on the strategies: [FL Strategy](../tutorials/simulation/build-the-scene/fl-strategy.md).

---

### Step 6: Turn on all the post-training options

Click **Post-training options** (top right of the scene) and turn on the four options:

| Option | State | Settings |
| --- | --- | --- |
| **Federated SHAP** | ON | Keep the defaults. *Include client results*: on. |
| **Threshold optimization** | ON | thresholdCriterion: `Youden's J` |
| **Holdout test** | ON | Where is the model tested? `Federated: client-side test, with the clients` · minimumSamples: `10` · *Include client results*: on |
| **Save the final model** | ON | modelName: `homr_sim_xgb` |

> 🖼️ **[IMAGE]** The Post-training options panel with the four options on and the badge showing 4.

What each option gives you, in one line:

* **Federated SHAP**: which features weigh most in the predictions, computed on each client.
* **Threshold optimization**: a decision threshold better suited to imbalanced data than 0.5.
* **Holdout test**: each client tests the final model on its holdout file, with the optimized threshold.
* **Save the final model**: a `homr_sim_xgb.medflmodel` file in `EXPERIMENTS/FL/Models`, which you can reuse later.

More details: [Post-training options](../tutorials/simulation/4-post-training-options.md).

Click **Save scene** and name it `GettingStarted_HOMR_XGB`.

---

### Step 7: Run the experiment

1. Click **Run**. A window lists the configurations of the scene: here, **one**. Check its settings.
2. Choose the database file: create a new one, for example `getting_started_poc.db`.
3. Click **Run Pipeline** and follow the progress bar.

> 🖼️ **[IMAGE]** The run window with one configuration and the post-training summary.

More details: [Run the experiment](../tutorials/simulation/5-run-the-experiment.md).

---

### Step 8: Explore the results

When the run is done, open the results. Take a few minutes to click through the tabs:

| What to look at | What it shows |
| --- | --- |
| **Training and evaluation metrics** | The AUC and the loss of the global model over the 5 rounds. |
| **Client test results** | The metrics of the final model on each client's test split. |
| **Federated SHAP** | The features that weigh most in the predictions, overall and per client. |
| **Optimized threshold** | The threshold chosen with Youden's J, with its sensitivity and specificity. |
| **Holdout results** | The performance on the two holdout files, combined and per client. **This is the most reliable result.** |

> 🖼️ **[IMAGE]** The results window with the Holdout results tab open.

{% hint style="success" %}
**Do not worry about the exact numbers.** The goal of this PoC is to see what MEDfl gives you, not to reach a target AUC. Keep your holdout AUC in mind: you will compare it with the real-world run.
{% endhint %}

More details on each tab: [Analyse the results](../tutorials/simulation/6-analyse-the-results.md).

*You have run your first federated experiment* :tada:*! Now let's do it on real computers.*

{% content-ref url="2-real-world.md" %}
[2. Real-world mode](2-real-world.md)
{% endcontent-ref %}
