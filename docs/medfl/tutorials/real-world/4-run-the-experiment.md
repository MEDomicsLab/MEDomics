---
description: Start the federated server and follow the training on the sites.
---

# 4. Run the experiment

When you run a real-world scene, the coordinator starts the federated server, sends the configuration to the sites, and the sites train the model on their own data. You follow everything live from the run window.

## Step 1. Check before running

* [ ] Every site is **ready**: all the lines of its client app window are green. See [Prepare the sites](1-prepare-the-sites.md#checking-that-the-sites-are-ready).
* [ ] Every **FL Network** node is **green**: the network was validated, with the sites that take part. See [FL Network](build-the-scene/fl-network.md).
* [ ] The **ML Strategy** node has a **target column**.
* [ ] No node shows an orange <i class="fa-triangle-exclamation">:triangle-exclamation:</i> tag, and the **Post-training options** button shows no red **!**.
* [ ] The **MEDfl app stays open** and the coordinator stays awake until the end of the run.

{% hint style="success" %}
**First time on these sites?** Do a short test run first, with **Number of Rounds** = `2` in the [FL Strategy](build-the-scene/fl-strategy.md) node. It checks the whole chain in a few minutes. Then set the rounds back and run for real.
{% endhint %}

## Step 2. Open the run window

Click **Run** <i class="fa-circle-play">:circle-play:</i> at the top right of the scene. The **Run Server** window opens, with one tab per configuration (**Pipeline 1**, **Pipeline 2**...). Each tab shows the settings of its nodes. Check them.

<figure><img src="../../.gitbook/assets/rw-run-modal.png" alt="The Run Server window before the run"><figcaption><p>The configurations of the scene, before the run.</p></figcaption></figure>

### Generate the code (optional)

At the top of the window, **Generate code** writes the code of a configuration as two Jupyter notebooks: one for the server and one for the clients. Choose the pipeline and click **Generate Code**. The notebooks `Server.ipynb` and `Client.ipynb` are saved in the `notebooks` folder of the scene.

Use them to reproduce the experiment outside the app, or to see how MEDfl is called.

## Step 3. Start the server

Click **Run Server**. The app:

1. checks the configuration (for example, that a transfer learning model is a `.medflmodel` file);
2. starts the federated server on the coordinator;
3. sends the configuration to the validated sites, which connect to the server.

A banner shows *Waiting for N clients to connect*, then *All clients are connected*, and the training starts.

{% hint style="info" %}
**The configurations run one after another.** Each one waits for its sites, trains, runs its post-training options, then the next one starts.
{% endhint %}

## Step 4. Follow the training

The window now shows one tab per configuration (**Configuration 1**, **Configuration 2**...). In each tab, the icons on the left open these views:

| View | What it shows |
| --- | --- |
| **Server metrics** | The metrics of the global model over the rounds, in two tabs: **Training** and **Evaluation**. For XGBoost, also the importance of the features. |
| **Client metrics** | The same metrics for each site, in **Training** and **Evaluation** tabs. |
| **SHAP** | The federated SHAP results, at the end of the run, when the option is on. |
| **Federated holdout test / optimized threshold** | The holdout results and the optimized threshold, at the end of the run, when these options are on. |
| **Communication flow** | A live view of the exchanges: which sites are training, and when the server aggregates. |
| **Client properties** | The details of each site: hostname, operating system, hardware, dataset. |
| **Client logs** | The logs of each site. |

Below the views, **Server Logs** shows the messages of the server for the configuration.

<figure><img src="../../.gitbook/assets/rw-run-progress.png" alt="The run window during the training"><figcaption><p>Following a run: server metrics and server logs.</p></figcaption></figure>

On each site, the **Training** tab of the client app also shows the rounds, and ends with *Last training: success*.

You can close the run window during the run: the training goes on. Click **Show results** at the top right of the scene to open it again.

## Step 5. At the end of the run

When the last round and the post-training options are done:

* click **Save results** to keep the results. See [Analyse the results](5-analyse-the-results.md#saving-the-results);
* the final model is saved, if **Save the final model** was on;
* click **Stop Server** to stop the server and free the sites.

{% hint style="warning" %}
**Results are not saved automatically.** Save them before closing the app or starting another run.
{% endhint %}

**Stop Server** also stops a run in progress, for example if a site cannot connect.

## If something goes wrong

| Problem | What to do |
| --- | --- |
| The run waits forever for the sites | Fewer sites are connected than the sites validated. Check the client apps, then validate the network again with the sites that are online. |
| *Config N: transfer learning ...* | The Model node uses transfer learning without a `.medflmodel` file. See [Model](build-the-scene/model.md#transfer-learning). |
| A site fails at the first round | Read its **Client logs**. Common causes: a feature or the target is missing in its `dataset.csv`, a text column, or missing values with a neural network. See [Prepare the sites](1-prepare-the-sites.md#rules-for-the-files). |
| *Federated holdout test of configuration N failed* | The training results are still available. Check the holdout files of the sites in the [network check](build-the-scene/fl-network.md#reading-the-check). |
| *The final model of configuration N could not be saved* | The training results are still available. The message gives the reason. |
| The sites connect but the training never starts | Port 8080 is blocked on the coordinator: run the coordinator script again. See [Setting up the coordinator](../../coordinator-setup.md#troubleshooting). |

For problems on a site, see the [troubleshooting of the client setup](../../real-world-client-setup.md#troubleshooting).

**Next:** [Analyse the results](5-analyse-the-results.md).
