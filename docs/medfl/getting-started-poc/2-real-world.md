# 2. Real-world mode

### Purpose

In simulation, MEDfl played every role on your computer. In a real study, each hospital keeps its data on its **own computer**, and only model updates and summary results travel over the network.

In this page, you run **the same experiment** as in [simulation](1-simulation.md) (same data, same XGBoost model, same post-training options) on **two real computers**.

---

### What you need

{% hint style="warning" %}
**You need two computers** connected to the internet. Each one plays a role:

| Computer | Role | Runs | Data |
| --- | --- | --- | --- |
| **Machine A** | **Server and client** | The MEDfl app (the coordinator and the federated server) **and** the site `client-1` | `client_1_train.csv`, `client_1_holdout.csv` |
| **Machine B** | **Client** | The site `client-2` only (no MEDfl app needed) | `client_2_train.csv`, `client_2_holdout.csv` |
{% endhint %}

```
           Machine A                                  Machine B
 ┌──────────────────────────────┐             ┌──────────────────┐
 │ MEDfl app + federated server │◄─Tailscale─►│ site client-2    │
 │ site client-1                │             │ data/dataset.csv │
 │ data/dataset.csv             │             │ data/holdout.csv │
 │ data/holdout.csv             │             └──────────────────┘
 └──────────────────────────────┘
```

> 🖼️ **[IMAGE]** A diagram of the two machines: Machine A (MEDfl app, server, site client-1) connected through a Tailscale network cloud to Machine B (site client-2), each with its `data/` folder.

The two computers are linked by **Tailscale**, a private and encrypted network. You do not need to change any router or firewall.

> **Time needed:** about 45 minutes for Machine A and 15 minutes for Machine B, plus 10 to 20 minutes of automatic installation the first time each site starts.

---

### Step 1: Set up Machine A (server and client)

1. **Install the MEDfl app**, if it is not done yet: see the [installation guide](../installation.md).
2. **Make it the coordinator**: follow [Setting up the coordinator](../coordinator-setup.md). It creates the Tailscale network and connects the app to it.
3. **Add a site on this same computer**: follow [Connecting client sites](../real-world-client-setup.md), with:
   * **Site name:** `client-1`
   * **Operating system:** the system of Machine A.

{% hint style="info" %}
Machine A has both roles: it runs the server **and** a client. This is normal: in [Connecting client sites](../real-world-client-setup.md), you are both the coordinator and the site operator.
{% endhint %}

### Step 2: Set up Machine B (client)

Follow [Connecting client sites](../real-world-client-setup.md) for Machine B, with:

* **Site name:** `client-2`
* **Operating system:** the system of Machine B.

Machine B does **not** need the MEDfl app: the setup script, made on Machine A, installs everything the site needs.

### Step 3: Put the data on each site

Each site reads two files from its `data` folder (`C:\medfl\data\` on Windows, `~/medfl/data/` on macOS and Linux). Copy the PoC files there **and rename them**:

| Site | PoC file | Copy it as |
| --- | --- | --- |
| `client-1` (Machine A) | `client_1_train.csv` | `dataset.csv` |
| | `client_1_holdout.csv` | `holdout.csv` |
| `client-2` (Machine B) | `client_2_train.csv` | `dataset.csv` |
| | `client_2_holdout.csv` | `holdout.csv` |

{% hint style="danger" %}
**The file names matter.** A site only reads `dataset.csv` and `holdout.csv`.
{% endhint %}

A site is ready when every line of its client app window is green. See [What a ready site looks like](../real-world-client-setup.md#what-a-ready-site-looks-like).

> 🖼️ **[IMAGE]** The client app window of `client-2`, all lines green, with `dataset.csv ✓ · holdout.csv ✓`.

---

### Step 4: Build the real-world scene

On **Machine A**, open the MEDfl module and choose **Real-world mode**. Build this scene:

```
Model  →  FL Network  →  ML Strategy  →  FL Strategy
```

> 🖼️ **[IMAGE]** The complete real-world scene: Model → FL Network → ML Strategy → FL Strategy.

#### 4.1 Model node

**Same model as in simulation:** choose **XGBoost** and set:

| Setting | Value |
| --- | --- |
| **xgb_mode** | `bagging` |
| **xgb_eval_metric** | `auc` |
| **xgb_local_num_boost_round** | `10` |
| **xgb_max_depth** | `6` |
| **xgb_eta** | `0.1` |

#### 4.2 FL Network node

1. Open the **FL Network** node. You should see the server (Machine A) and the two sites, `client-1` and `client-2`.
2. Open the network check window, **select both sites**, and check that each one is online and has its dataset (5,440 rows for `client-1`, 4,451 for `client-2`).
3. **Validate the network.** The node turns from orange to green.

> 🖼️ **[IMAGE]** The network check window with `client-1` and `client-2` selected and their dataset statistics.

#### 4.3 ML Strategy node

| Setting | Value |
| --- | --- |
| **Target column** | `oym` |
| **Select columns** | All the columns except `oym` |
| **Split mode** | `Global` |
| **Test fraction** | `0.15` |
| **Validation fraction** | `0.2` |

#### 4.4 FL Strategy node

| Setting | Value |
| --- | --- |
| **Server Address** | `0.0.0.0:8080` |
| **Number of Rounds** | `5` |
| **Fraction Fit** | `1` |
| **Fraction Evaluate** | `1` |
| **Min Fit Clients** | `2` |
| **Min Evaluate Clients** | `2` |
| **Min Available Clients** | `2` |
| **Strategy** | `FedXgbBagging` |

{% hint style="info" %}
For XGBoost, the way the clients' trees are combined comes from **xgb_mode** in the Model node (`bagging`).
{% endhint %}

More details on these nodes: [Real-world scene](../federated-learning-module.md#real-world-scene).

#### 4.5 Post-training options

Click **Post-training options** and turn on the four options, as in simulation:

| Option | State | Settings |
| --- | --- | --- |
| **Federated SHAP** | ON | Keep the defaults. *Include client results*: on. |
| **Threshold optimization** | ON | thresholdCriterion: `Youden's J` |
| **Holdout test** | ON | Holdout file name: `holdout.csv` · minimumSamples: `10` · *Include client results*: on |
| **Save the final model** | ON | modelName: `homr_rw_xgb` |

> 🖼️ **[IMAGE]** The real-world Post-training options panel with the four options on.

Save the scene as `GettingStarted_HOMR_XGB_RW`.

---

### Step 5: Run the experiment

1. Check that both sites are green in their client app, and that the **FL Network** node is green.
2. Click **Run**. The server starts on Machine A and sends the configuration to the two sites.
3. Follow the training window: the progress of each round, and the logs of the server and of each site.

> 🖼️ **[IMAGE]** The real-world training window during a run.

On each site, the **Training** tab of the client app ends with *Last training: success*.

{% hint style="warning" %}
**Keep both computers on and the MEDfl app open on Machine A** until the run is finished.
{% endhint %}

---

### Step 6: Explore the results

When the run is done, use the icons on the left of the run window:

| View | What it shows |
| --- | --- |
| **Server metrics** | The AUC and the loss of the global model over the 5 rounds, and the feature importance of the XGBoost model. |
| **Client metrics** | The same metrics for each site. |
| **SHAP** | The features that weigh most, overall and per site. |
| **Federated holdout test / optimized threshold** | The threshold chosen with Youden's J, and the holdout results, pooled over the two sites and per site. |
| **Client properties** | The details of each site. |

> 🖼️ **[IMAGE]** The Federated holdout test view of the real-world run.

Click **Save results**, enter a name (for example `homr_rw_xgb`) and save: the results are saved next to the scene and can be opened again from the Explorer. The final model is saved on Machine A in `EXPERIMENTS/FL/Models/RealWorld/homr_rw_xgb/`.

More details: [Analyse the results](../tutorials/real-world/5-analyse-the-results.md).

{% hint style="success" %}
**Compare with your simulation.** The holdout AUC should be in the same range as in [simulation](1-simulation.md#step-8-explore-the-results). This shows that what you prepare in simulation behaves the same way on real computers.
{% endhint %}

### Something went wrong?

| Problem | What to do |
| --- | --- |
| A site does not appear in the FL Network node | Check its client app window. The MEDfl app must stay open on Machine A. |
| The FL Network node stays orange | Open the network check window, select both sites again and validate. |
| The run waits forever at the first round | Only one site is connected. Check both client apps. |
| A site sends no holdout results | Its `holdout.csv` is missing or misnamed. |

For anything else, see the troubleshooting sections of [Setting up the coordinator](../coordinator-setup.md#troubleshooting) and [Connecting client sites](../real-world-client-setup.md#troubleshooting).

---

## Conclusion

Congratulations, you have completed the Getting Started PoC :tada:!

You have built a federated experiment, trained an XGBoost model on two clients without moving their data, explained it with SHAP, optimized its threshold, tested it on holdout data and saved it, first in simulation and then on real computers.

**Where to go next:**

* Go further with a complete study: [Mortality Prediction PoC (MIMIC)](../poc/README.md): nine clients, transfer learning, differential privacy and a full results analysis.
* Learn every option of a simulation: [Simulation tutorial](../tutorials/simulation/README.md).
* Understand the two modes: [Simulation vs real world](../concepts/simulation-vs-real-world.md).
