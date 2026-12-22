---
description: The files each site needs, and how to check that the sites are ready.
---

# 1. Prepare the sites

In real-world mode, there is no master dataset and no client file to select in the app. **Each site reads its own files** from its `data` folder, on its own computer.

## The files of a site

| File | Required? | Role |
| --- | --- | --- |
| `dataset.csv` | Yes | The site's training data. The site splits it into train, validation and test sets (see the [ML Strategy node](build-the-scene/ml-strategy.md)). |
| `holdout.csv` | No | Data never used for training, for the [holdout test](3-post-training-options.md#holdout-test). |

{% hint style="danger" %}
**The file names matter.** A site reads exactly `dataset.csv`. The holdout file is `holdout.csv` by default: you can choose another name in the post-training options, but it must then be the same on every site.
{% endhint %}

## Where to put the files

Each site has its own folder, created by the setup scripts:

| | First site of a computer | Other sites of the computer |
| --- | --- | --- |
| Windows | `C:\medfl\data\` | `C:\medfl_sites\<site>\data\` |
| macOS and Linux | `~/medfl/data/` | `~/medfl_sites/<site>/data/` |

The sites script opens these folders for you during the setup. See [Connecting client sites](../../real-world-client-setup.md#appendix-where-the-files-are).

## Rules for the files

* **Format:** CSV only.
* **Same columns on every site:** the app only offers the columns that **all** the selected sites have. A column missing on one site cannot be used.
* **Target:** a binary column with the values **0 and 1**, present on every site.
* **Features:** numeric only. Text columns are not encoded: convert them to numbers before (for example, one-hot encoding), the same way on every site.
* **Holdout file:** the same columns as `dataset.csv`, and no patient that is also in `dataset.csv`.

{% hint style="warning" %}
**The sites train on their data as it is.** Unlike the simulation, a real-world site does not fill missing values and does not standardize the features, because the sites do not share statistics about their data. So:

* **Neural network:** the file must have **no missing values**, and features on similar scales work best (for example, standardize them with the same rule on every site).
* **XGBoost:** missing values are allowed (XGBoost handles them), and no scaling is needed.
* **Transfer learning from a simulation model:** the sites fill and standardize the features with the values saved in the simulation model, so they follow the simulation exactly. See [Model](build-the-scene/model.md#transfer-learning).
{% endhint %}

## Checking that the sites are ready

A site is ready when every line of its **client app** window is green: Tailscale, Data, Agent, MEDfl, Coordinator connection and Registration. The **Data** line shows `dataset.csv ✓` and, if there is one, `holdout.csv ✓`.

<figure><img src="../../.gitbook/assets/rw-client-app-ready.png" alt="The client app window of a ready site"><figcaption><p>A ready site: every line is green.</p></figcaption></figure>

Without the client app, run the status script on the site's computer. See [What a ready site looks like](../../real-world-client-setup.md#what-a-ready-site-looks-like).

You will check the data of the sites again from the app, in the [FL Network node](build-the-scene/fl-network.md): their number of rows, their columns and their holdout file.

**Next:** [Build the scene](build-the-scene/README.md).
