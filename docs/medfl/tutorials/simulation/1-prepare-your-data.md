---
description: The files a simulation needs, and the rules they must follow.
---

# 1. Prepare your data

A simulation uses three kinds of CSV files:

| File | Required? | Role |
| --- | --- | --- |
| **Master dataset** | Yes | Defines the columns and the target of the experiment. Selected in the **Dataset** node. |
| **Client datasets** | Yes, one per client | The data of each simulated site. Selected in each **Client** node. |
| **Holdout datasets** | No | Data never used for training, to test the final model. See [Post-training options](4-post-training-options.md). |

## Rules for every file

* **Format:** CSV only.
* **Same columns:** every client file and every holdout file must have **exactly the same columns** as the master dataset, including the target.
* **Target:** a binary column with the values **0 and 1**. Rows whose target is not a number are dropped.
* **Features:** numeric only. Text columns are not encoded: convert them to numbers before (for example, one-hot encoding).
* **Missing values:** allowed. They are replaced by the mean of their column.
* **No scaling needed:** the app standardizes the features itself, with one scaler fitted on the training clients.

{% hint style="warning" %}
The app does not compare the columns of the files when you select them. If a client file has different columns, the error only appears when you run the experiment.
{% endhint %}

## Simulating the sites

Split your data into one CSV file per client, to mimic how the data is spread across the sites. For example:

* **By real origin:** one file per hospital, if your data has a site column.
* **Randomly:** equal random parts, for a balanced network.
* **Unevenly:** different sizes or class ratios, to test how the model behaves when sites differ.

Each client is either:

* a **Train node**: it trains the model, and part of its rows are kept to test it (see the test and validation fractions in the [Dataset node](build-the-scene/dataset-and-network.md#dataset-node));
* a **Test node**: it does not train, and the model is tested on all its rows.

You need **at least one Train node**.

## Where to put the files

Put the master and client files anywhere in your workspace, for example in `DATA/my_study/`. The file lists of the nodes show every CSV file of the workspace.

There are two exceptions:

* **Centralized holdout files** must be in a folder named `holdout`, such as `DATA/holdout`.
* **Client holdout files** (federated holdout test) can be anywhere.

{% hint style="info" %}
To add files to the workspace, copy them into the workspace folder, or drag them into the **Explorer**.
{% endhint %}

## Example

```
my-workspace/
└── DATA/
    ├── my_study/
    │   ├── master.csv        ← master dataset
    │   ├── client_1.csv      ← Train node
    │   ├── client_2.csv      ← Train node
    │   └── client_3.csv      ← Test node
    └── holdout/
        └── holdout.csv       ← centralized holdout test
```

**Next:** [Build the scene](build-the-scene/README.md).
