---
description: Choose the database file and run every configuration of the scene.
---

# 5. Run the experiment

## Step 1. Choose the database file

MEDfl stores the network, the clients, the datasets and the test results of a run in a **database file** (SQLite, `.db`). Choose it **before** running.

1. Click **Select a DB file** at the top left of the scene. It shows a **!** while no file is chosen.
2. Choose:
   * **New DB File**: enter a **DB file name**. The file is created as `EXPERIMENTS/FL/DB/<name>.db`.
   * **Existing DB file**: pick a `.db` file of the workspace.
3. Click **Confirm**. The message *The configuration is set up* confirms it.

<figure><img src="../../.gitbook/assets/sim-db-modal.png" alt="The Select a Database file window"><figcaption><p>Choosing the database file.</p></figcaption></figure>

{% hint style="warning" %}
The app does not stop you from running without a database file. Always check that the **!** is gone before clicking Run.
{% endhint %}

## Step 2. Check the scene

Before running, check that:

* [ ] no node shows an orange <i class="fa-triangle-exclamation">:triangle-exclamation:</i> tag (Run is disabled otherwise);
* [ ] the **Post-training options** button shows no red **!**;
* [ ] every path goes from the Dataset node to an FL Strategy node;
* [ ] the minimum numbers of clients of each FL Strategy are not greater than the number of clients.

## Step 3. Run

1. Click **Run** <i class="fa-circle-play">:circle-play:</i> at the top right.
2. The window **List of configurations to Run** opens, with one tab per configuration (**Pipeline 1**, **Pipeline 2**...). Each tab shows the settings of its nodes and of the post-training options. Check them.
3. Click **Run Pipeline**.

<figure><img src="../../.gitbook/assets/sim-run-modal.png" alt="The list of configurations to run"><figcaption><p>The configurations of the scene, before the run.</p></figcaption></figure>

{% hint style="info" %}
If the configurations contain an **Optimize** node, the button reads **Optimise hyperparameters** and the run performs the optimization instead. See [Hyperparameter optimization](3-hyperparameter-optimization.md).
{% endhint %}

## Step 4. Follow the progress

A progress bar at the bottom of the scene shows the current step and the percentage. The configurations run **one after another**. For each one, the steps are:

1. Creating the network, the master dataset and the federated setup
2. Creating the clients and the federated dataset
3. Creating the model, the server strategy and the server
4. Running the FL pipeline (the federated rounds)
5. Testing the model
6. The post-training options that are on: threshold optimization, holdout test...

At the end, the message **Pipeline training completed!** appears.

The run cannot be stopped from the app once it has started. On a large scene, start with few rounds to check that everything works.

## If something goes wrong

* **A node's settings are wrong** (for example a missing value, or more minimum clients than clients): an error window explains the problem. Fix the node and run again.
* **After an error**, a red **See last error** button appears on the left of the scene, to read the error again.
* **The final model could not be saved** or **the holdout test failed**: a message gives the reason. The training results are still available.
* **The server is not running:** check **Settings**. See [Installation](../../installation.md#step-4-check-that-everything-is-ready).

**Next:** [Analyse the results](6-analyse-the-results.md).
