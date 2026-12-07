# 6. Real-World Deployment (Optional)

### Purpose

Until now, MEDfl simulated the nine hospitals on your computer. In a real study, each hospital runs its own computer, and its data never leaves it. In this optional page, you run **the same experiment** (neural network, transfer learning, FedAvg) in **real-world mode**: the server runs in MEDomicsLab, and each client is a real computer connected through a private **Tailscale** network.

{% hint style="warning" %}
**This page needs more than one computer** (or at least separate client sites on other machines) and some setup time: about 15 minutes per client computer, plus 10 to 20 minutes for MEDfl to install itself on each site at its first start.
{% endhint %}

{% hint style="info" %}
**No reference results for this page.** The goal is to show that the workflow you learned in simulation works on real computers. Your results should be close to the simulation results of [step 3](3-run-the-experiment.md), but not identical: the holdout test is done differently (see Step 4) and real runs have their own randomness.
{% endhint %}

### How the real-world setup works

| Role | Who | What runs there |
| --- | --- | --- |
| **Coordinator** | You, in MEDomicsLab | The federated server, the scene, the results. |
| **Client site** | Each "hospital" | The MEDfl agent, with the site's `dataset.csv` and `holdout.csv`. |

The coordinator and the sites are connected through a **Tailscale** private network. Only model updates, dataset statistics and aggregated results travel through it, never the patients' rows.

> 🖼️ **[IMAGE]** A diagram of the real-world setup: the coordinator computer (MEDomicsLab + server) in the centre, connected through a Tailscale network cloud to several client computers, each with a `data/` folder containing `dataset.csv` and `holdout.csv`.

### Step 1: Set up the coordinator and the sites

Follow the two setup guides, then come back here:

1. [Setting up the coordinator](<add link to the coordinator-setup page>): install MEDomics, create the study's Tailscale network and connect MEDomicsLab to it.
2. [Connecting client sites](<add link to the real-world-client-setup page>): create a setup script for each client computer and run it there.

Create **one site per PoC client**. You can use up to nine sites (`site_1` to `site_9`), as in the simulation.

{% hint style="info" %}
**Fewer computers than sites?** One computer can host several sites, each with its own folder and data. This is fine for a demonstration, but remember that it does not give the separation of real hospitals.
{% endhint %}

### Step 2: Put the data on each site

Each site reads its data from its `data` folder (`C:\medfl\data\` or `~/medfl/data/` for the first site of a computer, `C:\medfl_sites\<site>\data\` or `~/medfl_sites/<site>/data/` for the others).

For each site *k*:

| File in the PoC archive | Copy it to the site's `data` folder as |
| --- | --- |
| `real_world/site_k/dataset.csv` (same rows as `mimic_simul_k.csv`) | `dataset.csv` |
| `real_world/site_k/holdout.csv` (part *k* of the holdout) | `holdout.csv` |

{% hint style="danger" %}
**The file names matter.** Each site looks for exactly `dataset.csv` and `holdout.csv`. A file with another name will not be found.
{% endhint %}

When a site is ready, every line of its client app window is green (Tailscale, Data, Agent, MEDfl, Coordinator connection, Registration).

> 🖼️ **[IMAGE]** A client app window of one site, with all the status lines green and `dataset.csv ✓ · holdout.csv ✓` on the Data line.

### Step 3: Build the real-world scene

1. In MEDomicsLab, open the MEDfl module and choose **Real-world mode**.
2. Build the scene below. Its name in this PoC is `MEDfl_PoC_RW_FedAvg_TL`.

```
Model  →  FL Network  →  ML Strategy  →  FL Strategy
```

> 🖼️ **[IMAGE]** The complete real-world scene: Model → FL Network → ML Strategy → FL Strategy.

#### 3.1 Model node

Same model as in simulation:

| Setting | Value |
| --- | --- |
| Model type | `Neural network` |
| Transfer learning | `Activate Transfer Learning` |
| **file** | `nn_deceased_pretrained.pth` |
| **optimizer** | `SGD` |
| **learning rate** | `0.001` |
| **Threshold** | `0.5` |
| **Local epochs** | `10` |

> 🖼️ **[IMAGE]** The Model node of the real-world scene with transfer learning activated and the pretrained model selected.

#### 3.2 FL Network node

1. Open the **FL Network** node. It shows the server (this computer) and the connected sites, grouped by computer.
2. Open the network check window and **select the sites** that take part.
3. For each site, check that it is online, that it has its dataset, and that the number of rows matches its `dataset.csv`.
4. **Validate the network.** The node turns from orange to green.

> 🖼️ **[IMAGE]** The FL Network node opened, showing the server and the connected sites.

> 🖼️ **[IMAGE]** The network check window: the selected sites, their dataset statistics and the columns shared by all the sites.

{% hint style="warning" %}
**The node must be green before you run.** An orange FL Network node means the network has not been validated, or a site went offline since.
{% endhint %}

#### 3.3 ML Strategy node

| Setting | Value |
| --- | --- |
| **Select the columns** | All the feature columns of the PoC files (every column except the target `deceased`). |
| **Split mode** | `Global` |
| **Test fraction** | `0.15` |
| **Validation fraction** | `0.2` |

> 🖼️ **[IMAGE]** The ML Strategy node with the columns selected and the Global split mode (test 0.15, validation 0.2).

{% hint style="info" %}
Only the columns present on **every** selected site are offered. If a column is missing from the list, one of the sites has a different file.
{% endhint %}

#### 3.4 FL Strategy node

Set *N* to the number of sites taking part.

| Setting | Value |
| --- | --- |
| **Server Address** | `0.0.0.0:8080` |
| **Number of Rounds** | `10` |
| **Fraction Fit** | `1` |
| **Fraction Evaluate** | `1` |
| **Min Fit Clients** | *N* |
| **Min Evaluate Clients** | *N* |
| **Min Available Clients** | *N* |
| **Strategy** | `FedAvg` |

> 🖼️ **[IMAGE]** The real-world FL Strategy node with the values of the table.

#### 3.5 Post-training options

Click **Post-training options** and set:

| Option | State | Settings |
| --- | --- | --- |
| **Threshold optimization** | ON | Criterion: `Youden's J` |
| **Holdout test** | ON | Holdout file name: `holdout.csv` · Include client results: on |
| **Save the final model** | ON | Model name: `poc_rw_fedavg_tl` |
| **Federated SHAP** | OFF | |

> 🖼️ **[IMAGE]** The real-world Post-training options panel with these settings.

{% hint style="info" %}
**In real-world mode, the holdout test is federated.** The holdout data cannot be gathered on the server either, so each site tests the final model on its own `holdout.csv` and sends back only summary numbers. MEDfl then combines them. This is why the PoC archive splits the holdout into one part per site.
{% endhint %}

Save the scene.

### Step 4: Run the experiment

1. Check that all the sites are green in their client app and that the **FL Network** node is green.
2. *(Recommended)* Do a short test run first with **Number of Rounds** = `2`, then set it back to `10`.
3. Click **Run**. The server starts and sends the configuration to the sites.

The training window shows:

* the progress of each round;
* the logs of the server and of each site;
* the metrics as they arrive.

> 🖼️ **[IMAGE]** The real-world training window during a run: round progress, server logs and one site's logs.

On each site, the **Training** tab of the client app shows the rounds and ends with *Last training: success*.

### Step 5: Read the results

The results window of a real-world run has these tabs:

| Tab | Content |
| --- | --- |
| **Overview** | The experiment configuration and the global metrics over the rounds. |
| **Client performance** | The metrics of each site. |
| **Device details** | Hostname, operating system and last connection of each site. |
| **Federated holdout test** | The holdout metrics, combined over the sites, and per site. |
| **Optimized threshold** | The threshold chosen with Youden's J. |
| **Client datasets** | The statistics of each site's dataset. |

> 🖼️ **[IMAGE]** The Overview tab of the real-world results.

> 🖼️ **[IMAGE]** The Federated holdout test tab, with the combined metrics and the per-site results.

Compare the federated holdout AUC with your simulation result (reference: **0.792**). A value in the same range shows that the experiment behaves the same way on real computers as in simulation.

The final model is saved in `EXPERIMENTS/FL/Models/RealWorld/poc_rw_fedavg_tl/`, with the model file and a `metadata.json`.

### Troubleshooting

| Problem | What to do |
| --- | --- |
| A site does not appear in the FL Network node | Check its client app window or run the status script on that computer. MEDomicsLab must stay open on the coordinator. |
| The FL Network node stays orange | Open the network check window, select the sites again and validate. |
| The run waits forever at the first round | Fewer sites are connected than **Min Available Clients**. Lower it or reconnect the missing sites. |
| A site sends no holdout results | Its `holdout.csv` is missing or has fewer usable rows than the minimum samples setting. |
| Size mismatch error when loading the model | A site's `dataset.csv` does not have the same feature columns as the PoC files. |

For other problems, see the troubleshooting sections of the two setup guides.

## Conclusion

Congratulations, you have completed the MEDfl PoC :tada:!

You have trained a neural network across nine hospitals without moving their data, started it from a pretrained centralized model, tested it on an independent holdout, and seen that it performs as well as centralized training. You have also measured what differential privacy costs, and run the same workflow on real computers.

You now have all the tools to build your own federated experiments in MEDfl. If you have questions or find a problem, [contact us](<add link>) or [report an issue](<add link>).
