---
description: Search for good neural network hyperparameters before federated training.
---

# 3. Hyperparameter optimization

The **Optimize** node searches for good hyperparameters of a **neural network** (layers, hidden size, learning rate...) before the federated training. You then reuse the best values in the Model node.

{% hint style="info" %}
The search runs **centrally on the master dataset** (80 % to train, 20 % to evaluate). It does not use the clients or the federated setup. Use it as a starting point for the federated model.
{% endhint %}

## Step 1. Add the Optimize node

Connect it between the Model node and the FL Strategy node:

```
Dataset → Network → Model → Optimize → FL Strategy
```

Choose the method on the node:

* **Grid Search Optimization** (default): tries every combination of the values you list.
* **Optuna central Optimization**: explores ranges of values with [Optuna](https://optuna.org), trial after trial.

## Step 2. Set the search

### Grid search

| Setting | Description |
| --- | --- |
| **Metric** | The score to maximize: precision, accuracy, recall or f1. |
| **Hidden dimentions** | Hidden sizes to try, separated by commas, for example `16,32,64`. |
| **Learning rate** | Learning rates to try, for example `0.001,0.01`. |
| **Max epochs** | Numbers of epochs to try, for example `10,20`. |

The grid tries every combination: here, 3 × 2 × 2 = 12 models.

### Optuna

| Setting | Description |
| --- | --- |
| **optimisation direction** | **maximize** for a score such as AUC. |
| **Number of trials** | Number of models Optuna trains, for example `50`. |

Under **Optimisable hyperparameters**, tick each hyperparameter and give its range:

| Hyperparameter | Range |
| --- | --- |
| **Number of layers** | Min and Max (integers) |
| **Hidden layers size** | Min and Max (integers) |
| **Number of epochs** | Min and Max (integers) |
| **Learning rate** | Min and Max, for example `0.0001` and `0.1` |
| **Optimizer** | One or more of Adam, SGD, RMSprop |

Tick and fill all of them: the app lists any missing field when you run. Optuna maximizes the **AUC** of the model.

## Step 3. Run the optimization

1. Choose a database file and click **Run**, as described in [Run the experiment](5-run-the-experiment.md).
2. In the run window, the button reads **Optimise hyperparameters** instead of Run Pipeline. Click it.

{% hint style="warning" %}
When a configuration has an Optimize node, **Run** runs the optimization, not the federated training. To train the model, remove the Optimize node (or connect the Model node directly to the FL Strategy) after the optimization.
{% endhint %}

## Step 4. Read and save the results

When the search ends, a window shows:

* the **Metric** and the **Best Score**;
* the **Best HyperParameters**;
* for Optuna, three plots: the optimization history, the parallel coordinates and the importance of each hyperparameter.

<figure><img src="../../.gitbook/assets/sim-optim-results.png" alt="The optimization results window"><figcaption><p>The results of an Optuna optimization.</p></figcaption></figure>

To keep them, click **Save results**, enter a file name and click **Save results** again. The app saves `<name>.medflopt` (and a `.json` copy) in `EXPERIMENTS/FL/Optimization`.

To view them again later, double-click the `.medflopt` file in the **Explorer**.

## Step 5. Use the best hyperparameters

1. Open the **Model** node, with **Deactivate Transfer Learning** selected.
2. Under **Optimization results files**, pick your `.medflopt` file.
3. The app fills **Number of layers**, **Hidden size**, **optimizer** and **learning rate**. Check them, and set **Local epochs**.
4. Connect the Model node to the FL Strategy node and run the federated training.

**Next:** [Post-training options](4-post-training-options.md).
