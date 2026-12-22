---
description: Choose the sites that take part and check their data.
---

# FL Network

The FL Network node holds the **real federated network**: the server (the coordinator's computer) and the sites that take part in the experiment. Unlike in simulation, you do not add the clients yourself: **the app shows the sites that are connected**, and you choose which ones take part.

Connect the **Model** node to the FL Network node, then connect the FL Network node to the [ML Strategy](ml-strategy.md) node.

{% hint style="warning" %}
**The node is orange until you validate the network, then green.** Validate it before every run: the run only uses the sites you validated.
{% endhint %}

## Opening the network

**Click the FL Network node** to open its sub-scene. The app draws the network from the study's Tailscale network:

* **the server** on the left: the coordinator's computer;
* **the connected sites** on the right, grouped by computer, each one linked to the server.

<figure><img src="../../../.gitbook/assets/rw-network-subscene.png" alt="The FL Network sub-scene"><figcaption><p>The server and the connected sites, grouped by computer.</p></figcaption></figure>

The view refreshes by itself every 10 seconds, as sites connect and disconnect. Click a computer to see its details: operating system, hardware and address.

The toolbar of the sub-scene:

| Where | Button | What it does |
| --- | --- | --- |
| Top left | **Check Network** | Opens the network check window (see below). It shows a red **!** until the network is validated, then reads **network checked**. |
| Top left | <i class="fa-arrows-rotate">:arrows-rotate:</i> | Refreshes the network now. |
| Top left | Summary | For example *2 sites connected on 2 machines*. **Show** also draws the computers of the Tailscale network that have no MEDfl site. |
| Top right | **Scripts** | Opens **Network setup**: the Tailscale connection of the coordinator and **Add a client site**. See [Connecting client sites](../../../real-world-client-setup.md). |
| Top center | Back | Returns to the main scene. |

{% hint style="info" %}
**A site is missing?** Check its client app window on its computer, and that the MEDfl app is open on the coordinator. See the [troubleshooting of the client setup](../../../real-world-client-setup.md#troubleshooting).
{% endhint %}

## Checking and validating the network

1. Click **Check Network**. The **Federated Learning Network Check** window opens with the list of connected sites.
2. Tick **Use** for each site that takes part (or **Select all**).
3. Click **Launch Check**. Each selected site sends a summary of its data (never its rows).
4. Read the results (see below).
5. Click **Validate Network**. The FL Network node turns green.

<figure><img src="../../../.gitbook/assets/rw-network-check.png" alt="The network check window"><figcaption><p>The network check: the selected sites and their datasets.</p></figcaption></figure>

### Reading the check

The **Overview** tab compares the sites:

| Column | What to check |
| --- | --- |
| **Status** | `Exists`: the site has its `dataset.csv`. `Missing`: it does not. |
| **Rows**, **Cols** | The size of each site's `dataset.csv`. The number of rows should match the site's file. |
| **Engine** | The data engine of the site. All the sites should use the same one. |
| **Holdout rows**, **Holdout missing columns** | The site's holdout file, when the [holdout test](../3-post-training-options.md#holdout-test) is on. |

Under the table, notes warn you when:

* some sites have **no holdout file** (in red when the holdout test is on);
* some holdout files **lack columns** of their site's dataset: the holdout test would fail on those sites;
* the **columns differ** across the sites: only the columns shared by **all** the selected sites can be used.

Each site also has its own tab, with the details of its `dataset.csv` (path, size, last change, shape, columns, missing values per column, summary of the numeric columns) and of its holdout file.

{% hint style="info" %}
The columns shared by all the selected sites are passed to the [ML Strategy](ml-strategy.md) node. This is where you will choose the target and the features.
{% endhint %}

**Next:** [ML Strategy](ml-strategy.md).
