---
description: Read the results of a simulation, compare its configurations and save them.
---

# 6. Analyse the results

## Opening the results

After a run, click **See results** at the top left of the scene. The **FL Pipeline results** panel opens at the bottom, with a badge showing the model type (Neural network or XGBoost).

{% hint style="warning" %}
**Results are not saved automatically.** Save them before closing the scene or running again. See [Saving the results](#saving-the-results).
{% endhint %}

While **See results** is on (**Results mode on**), the nodes cannot be moved or deleted. Click it again to go back to editing.

## Choosing a configuration

At the top of the panel, choose the configuration to show: **Config 1**, **Config 2**...

### Comparing configurations

When the scene has several configurations, the panel tells you how the selected one differs from the others, for example _Config 2 differs by: Aggregation algorithm_.

Click **Show configuration details** to see:

- **Key differences between the configurations**: a table with only the settings that change from one configuration to another;
- **Config N: all parameters**: every setting of the selected configuration. Turn on **Only differences** to hide the settings shared by all configurations.

Switch between **Config 1**, **Config 2**... to compare their metrics.

## Neural network results

Choose a view with the selector at the top of the results:

### Global results

<figure><img src="../../.gitbook/assets/sim-results-global.png" alt="The Global results view"><figcaption><p>The global results of a configuration.</p></figcaption></figure>

- **Summary cards:** Mean client AUC, Accuracy, F1 score and the number of participating clients.
- **Federated model performance by round:** accuracy, AUC and loss over the federated rounds. Turn on **Zoom on the values** to see small changes.
- **Confusion matrix:** true negatives, false positives, false negatives and true positives, with their percentages.
- **Detailed metrics:** sensitivity (recall), precision (PPV), specificity, negative predictive value, false positive rate...
- **Client performance:** a table with the samples, AUC, accuracy, recall, specificity, precision and F1 score of each client.

The metrics are measured on the **test sets of the clients**, with a threshold of 0.5. The accuracy, F1 score and other counts pool the confusion matrices of all clients; the AUC is the mean of the client AUCs.

### By node

Pick a client in **select node** to see its own metrics and confusion matrix, compared with the whole federation.

### Compare results

A bar chart of every metric for each client, to spot clients where the model performs worse. Use the save icon of the chart to export it as an image.

### Shap results

Shown when **Federated SHAP** was on. Tabs:

- **Global Importance**: the features that weigh most in the predictions;
- **Impact Direction** and **Direction Distribution**: whether high values of a feature push the prediction up or down;
- **Client Comparison**: the importance of the features for each client;
- **Detailed Results**: the values in a table.

### Holdout results

Shown when the **Holdout test** was on. See [The holdout test in detail](#the-holdout-test-in-detail) below.

### Optimized threshold

Shown when **Threshold optimization** was on without a holdout test: the chosen threshold and the metrics it gives on the learning set. These metrics are optimistic: confirm them with a holdout test.

## The holdout test in detail

### Why a holdout test?

The metrics of the **Global results** are measured on the clients' **test sets**. These rows were not used to train the model, but they come from the same files, and you probably looked at them many times while you compared configurations, strategies and settings. Each time you keep the configuration with the best test results, you adapt your choices to these rows a little more. In the end, the test results tend to be **optimistic**.

A **holdout set** is data kept aside from the start and used **once**, at the very end, to test the final model:

| | Learning set (train + validation + test) | Holdout set |
| --- | --- | --- |
| Used to train the model | Yes (train split) | **Never** |
| Used to choose the settings or the threshold | Yes | **Never** |
| What its metrics tell you | How well the model fits the data it was built on | **How the model is likely to perform on new patients** |

This makes the holdout result the most honest estimate of the model's performance, and the one to report in a study.

{% hint style="info" %}
**Good holdout data** comes from the same population as the training data but is never used before the final test. Ideally, it is also **different in time or place**: for example, patients admitted after the training period, or a hospital that did not take part in the training. This tells you whether the model generalizes, not only whether it fits.
{% endhint %}

### How the test is done

After the last federated round, the app tests the **final global model** on the holdout data:

1. **The same preparation as the training data.** The holdout rows go through the training preprocessing: the training columns in the training order, missing values filled with the column means, rows without a target removed, and the features **standardized with the scaler fitted on the training clients**. This is why you must give **raw**, non-normalized holdout files.
2. **Prediction.** The model gives each patient a probability of being positive.
3. **Decision.** A probability at or above the **decision threshold** is predicted positive. The threshold is the optimized one when **Threshold optimization** is on, otherwise the one set in the holdout options (0.5 by default).
4. **Metrics.** The predictions are compared with the true targets.

The test runs in one of two modes, chosen in the [Post-training options](4-post-training-options.md#3-holdout-test):

{% tabs %}
{% tab title="Centralized" %}
The **server** tests the model on **one holdout file** from `DATA/holdout`. The clients do not take part.

Use it when you have one shared holdout file, for example a public test set or data from an external hospital.
{% endtab %}

{% tab title="Federated" %}
**Each client** tests the model on **its own holdout file** (the **Node_Holdout** field of its Client node). The holdout data never leaves the client: each client sends only aggregate numbers to the server:

* its confusion matrix at the decision threshold (TP, FP, FN, TN) and its own metrics;
* two histograms of the predicted probabilities, one for the positives and one for the negatives.

The server then **pools** the clients' results:

* it **adds up the confusion matrices**, which gives the exact pooled accuracy, sensitivity, specificity, PPV, NPV and F1 score, as if all the holdout rows were in one file;
* it **adds up the histograms** to rebuild the pooled ROC curve and AUC. This AUC is exact up to the width of the histogram bins.

**Privacy safeguard:** a client with fewer usable holdout rows than **minimumSamples** (10 by default) sends only its number of rows, no metrics. It is reported as **skipped**. A client without a holdout file is reported as **missing**.

This mode works exactly like the holdout test of the [real-world mode](../real-world/README.md), so a simulation tells you what to expect on the real sites.
{% endtab %}
{% endtabs %}

### Reading the holdout results

<figure><img src="../../.gitbook/assets/sim-results-holdout.png" alt="The Holdout results view"><figcaption><p>The results of a holdout test.</p></figcaption></figure>

| Section | What it shows |
| --- | --- |
| **Holdout Dataset** | The file (or the clients), the number of samples, of positives and of negatives, and the threshold used. |
| **Holdout Performance** | AUC, accuracy, sensitivity (recall), specificity, PPV (precision), NPV and F1 score on the holdout data. |
| **ROC Curve** | The trade-off between sensitivity and false positive rate at every threshold. The diagonal line is chance. |
| **Confusion Matrix** | True and false positives and negatives at the decision threshold. |
| **Performance Comparison** | The holdout metrics next to the mean of the clients' internal test sets (*Client mean baseline*). |
| **Optimized Decision Threshold** | When threshold optimization was on: the chosen threshold, selected on the learning set. The **Holdout preserved** badge confirms that the holdout data was not used to choose it. |
| **Client results** | *Federated mode, with Include client results on:* the results of each client, and which clients were skipped or missing. |

**How to interpret them:**

* **Holdout close to the test sets:** the model generalizes well. The holdout result is the one to report.
* **Holdout clearly lower:** the model, or your choice of configuration, is overfitted to the learning data, or the holdout population is different. Try a simpler model, fewer rounds, or more regularization (for example differential privacy), and check that the holdout data is comparable.
* **Holdout higher:** often a matter of chance on a small holdout set. Check the number of samples before drawing conclusions.
* **One client much lower** (federated mode): the model may not suit that site's population. Look at its data and at the **By node** view.

{% hint style="warning" %}
**Keep the holdout untouched.** If you change your scene after looking at the holdout results, then test again on the same holdout, the holdout becomes one more test set and its results become optimistic too. Use it to confirm a final choice, not to make it.
{% endhint %}

* **AUC** does not depend on the threshold: it measures how well the model ranks positive patients above negative ones.
* **Sensitivity, specificity, PPV, NPV, accuracy and F1** depend on the threshold. AUC is empty when the holdout contains only one class.
* With **few positives**, the metrics can change a lot from one holdout set to another. Report the number of samples and positives with them.

## XGBoost results

For XGBoost, the panel shows summary cards (federated rounds, final number of trees, final AUC, accuracy and loss) and these tabs:

- **Training metrics**: metrics over the federated rounds, and the growth of the trees;
- **Evaluation metrics**;
- **Client test results**: the metrics of each client;
- **Feature importance**: computed from the final model, by **Gain**, **Weight** or **Cover**;
- **SHAP values**, **Holdout results**, **Optimized threshold**: when those options were on.

## Saving the results

1. In the results panel, click the save icon <i class="fa-floppy-disk">:floppy-disk:</i>.
2. Enter a **File name** and click ✓.
3. The results are saved as `<name>.medflres` (and a `.json` copy) in `EXPERIMENTS/FL/Results`.

To view them later, double-click the `.medflres` file in the **Explorer**. It opens in an **Experimentation results** tab.

## Using the final model

If **Save the final model** was on, each configuration's model is in `EXPERIMENTS/FL/Models` as a `.medflmodel` file, with its features, target, threshold and training settings. Use it as the starting point of a real-world experiment: see [Simulation vs real world](../../concepts/simulation-vs-real-world.md#from-simulation-to-the-real-world).

## What's next?

- Try other configurations: more rounds, another strategy, differential privacy...
- Follow the complete [Mortality Prediction PoC](../../poc/README.md).
- Run your best configuration on real sites: [Real world](../real-world/README.md).
