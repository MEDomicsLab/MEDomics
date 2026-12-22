# Getting Started PoC: MEDfl in Two Clients

This proof of concept (PoC) is a **guided first tour of MEDfl**. In about an hour, you will run the same small federated learning experiment twice:

1. in **simulation mode**, with two clients on your own computer;
2. in **real-world mode**, with two clients on two real computers.

The goal is **to learn how to use MEDfl and discover what it offers**, not to get the best possible model. We keep the setup small and the settings simple, and we point you to the full documentation whenever you want more details.

{% hint style="info" %}
**Looking for a complete, end-to-end study?** See the [Mortality Prediction PoC (MIMIC)](../poc/README.md). It covers nine clients, transfer learning, differential privacy and a full analysis of the results.
{% endhint %}

> 🖼️ **[IMAGE]** An overview figure: two hospital icons (*Client 1*, *Client 2*) each with its own data, connected to a server icon; an XGBoost model travelling between them; on the right, the four post-training outputs (SHAP, threshold, holdout test, saved model).

## What you will learn

By the end of this PoC, you will know how to:

* Build a federated **scene** in MEDfl: a dataset, a network of clients, a model and a strategy.
* Train an **XGBoost** model across two clients without moving their data.
* Use **all the post-training options**:
  * **Federated SHAP**: see which features drive the model;
  * **Threshold optimization**: pick a better decision threshold;
  * **Holdout test**: test the final model on data never used for training;
  * **Save the final model**: keep it as a `.medflmodel` file.
* Read the results window.
* Move the same experiment from **simulation** to **real computers**.

## The prediction task

The model predicts **one-year mortality** after a hospital visit: a binary classification, with the target column `oym` (1 = the patient died within one year, 0 = the patient survived).

## About the dataset

The data comes from a **synthetic** dataset of hospital visits, published on Zenodo:

> Laribi H., Raymond N., Taseen R., Poenaru D., Vallières M. *Leveraging patients' longitudinal data to improve the Hospital One-year Mortality Risk* (v1, 2024). Zenodo. [https://doi.org/10.5281/zenodo.12954673](https://doi.org/10.5281/zenodo.12954673). License CC BY 4.0.
> Related paper: [https://doi.org/10.1007/s13755-024-00332-4](https://doi.org/10.1007/s13755-024-00332-4)

{% hint style="success" %}
**The data is synthetic.** It was generated from real hospital data with the AVATAR method, so it contains no real patients. You can use it freely for learning, within the terms of the CC BY 4.0 license.
{% endhint %}

To keep the PoC small and fast, we keep **one random visit per patient**, take **10% of the patients**, and split them into two clients. Each client then keeps 20% of its rows as a **holdout** file, never used for training:

| Client | Training file | Rows | Holdout file | Rows |
| --- | --- | --- | --- | --- |
| **Client 1** | `client_1_train.csv` | 5,440 | `client_1_holdout.csv` | 1,360 |
| **Client 2** | `client_2_train.csv` | 4,451 | `client_2_holdout.csv` | 1,113 |

About 11 to 12% of the visits have `oym = 1`, so the classes are **imbalanced**. This is why the PoC uses the **AUC** as its main metric and turns on threshold optimization.

## Before you start

* [ ] The **MEDfl app is installed** and ready. If not, follow the [installation guide](../installation.md).
* [ ] A **workspace** is open. If you are new to the app, take two minutes to read the [interface overview](../interface-overview.md).
* [ ] For the real-world part only: **two computers**. See [Real-world mode](2-real-world.md#what-you-need).

## Get the data

1. Download the PoC files: <add the download link> (`MEDfl_GettingStarted_PoC.zip`).
2. In your workspace, create the folder `DATA/getting_started_poc/` and put the four CSV files in it.

Your workspace should look like this:

```
<your workspace>/
└── DATA/
    └── getting_started_poc/
        ├── client_1_train.csv
        ├── client_1_holdout.csv
        ├── client_2_train.csv
        └── client_2_holdout.csv
```

> 🖼️ **[IMAGE]** The workspace explorer with the `DATA/getting_started_poc` folder expanded and the four CSV files.

{% hint style="info" %}
**Want to build the files yourself?** Download `dataset.csv` from the [Zenodo record](https://zenodo.org/records/12954673), then run the script [`creating_homr_any_visit.py`](../../data/creating_homr_any_visit.py) in the same folder. It creates the four files with a fixed seed, so you get the same rows as ours.
{% endhint %}

## The steps

{% stepper %}
{% step %}
### [1. Simulation mode](1-simulation.md)

Build and run the experiment on your computer: two clients, an XGBoost model, and all the post-training options.
{% endstep %}

{% step %}
### [2. Real-world mode](2-real-world.md)

Run the same experiment on two real computers: one is the server and a client, the other is a client.
{% endstep %}
{% endstepper %}
