---
description: Read the results of a real-world run, save them and open them again.
---

# 5. Analyse the results

The results of a real-world run are shown **live in the run window** (see [Follow the training](4-run-the-experiment.md#step-4-follow-the-training)). This page explains how to read them, how to save them, and how to open them again later.

## Training and evaluation metrics

In the run window, open **Server metrics**:

* **Training**: the metrics of the global model on the training sets of the sites, over the rounds;
* **Evaluation**: the metrics on the sites' **test sets**, over the rounds.

Look at how the curves evolve: a loss going down and an AUC going up then levelling off is the expected shape. If the evaluation metrics get worse in the last rounds while the training metrics keep improving, the model is overfitting: use fewer rounds or fewer local epochs.

For **XGBoost**, the view also shows the **feature importance** of the final model.

**Client metrics** shows the same curves for each site. A site much lower than the others may have a different population, fewer rows, or a problem in its data: look at it in the [network check](build-the-scene/fl-network.md#reading-the-check).

<figure><img src="../../.gitbook/assets/rw-results-metrics.png" alt="The server metrics of a real-world run"><figcaption><p>The metrics of the global model over the rounds.</p></figcaption></figure>

## SHAP

Shown when **Federated SHAP** was on: the features that weigh most in the predictions, pooled over the sites, and per site when **Include client results** was on. The views are the same as in simulation: see [Shap results](../simulation/6-analyse-the-results.md#shap-results).

## Holdout test and optimized threshold

Open **Federated holdout test / optimized threshold**. When the options were on, it shows:

| Section | What it shows |
| --- | --- |
| **Optimized threshold** | The threshold chosen on the sites' learning sets, with its criterion. |
| **Holdout performance** | AUC, accuracy, sensitivity, specificity, PPV, NPV and F1 score, **pooled over all the holdout files** of the sites. |
| **ROC curve** and **confusion matrix** | The pooled ROC curve, and the true and false positives and negatives at the decision threshold. |
| **Client results** | *With Include client results on:* the results of each site. |
| **Excluded sites** | The sites **without a holdout file**, the sites **skipped** (fewer usable rows than **minimumSamples**) and the sites that **failed**. |

<figure><img src="../../.gitbook/assets/rw-results-holdout.png" alt="The federated holdout test results"><figcaption><p>The pooled holdout results and the results of each site.</p></figcaption></figure>

The **holdout result is the one to report**: it is measured on patients never used to train the model or to choose its threshold. The pooled metrics are computed as if all the holdout rows were in one file, although they never left their sites.

To learn how to interpret these numbers, see [The holdout test in detail](../simulation/6-analyse-the-results.md#the-holdout-test-in-detail) in the simulation tutorial: everything there applies to the real world.

{% hint style="info" %}
**Compare with your simulation.** If you prepared the experiment in simulation, compare the real-world holdout AUC with the simulation one. Close values mean the experiment behaves on the real sites as you expected. A clear gap may mean that the real sites differ from the simulated ones (other populations, other data quality).
{% endhint %}

## Saving the results

**Results are not saved automatically.** At the end of the run, in the run window:

1. Click **Save results**.
2. Enter a **File name** and click the save icon <i class="fa-floppy-disk">:floppy-disk:</i>.
3. The message *Experimentation results saved successfully* confirms it.

The results are saved in the folder of the scene, `EXPERIMENTS/FL/Sceans/FL_RW_<scene>_<date>/`, as `<name>.medflrw` (and a `.json` copy). If the scene was never saved, the app saves it first.

## Opening saved results

In the **Explorer**, double-click the `.medflrw` file. It opens the **Federated Learning Experiment Dashboard**, with these tabs:

| Tab | What it shows |
| --- | --- |
| **Overview** | The experiment configuration (strategy, rounds, start date, total time), the global metrics over the rounds, and the distribution of the sites' computers. |
| **Client Performance** | The metrics of each site over the rounds. |
| **SHAP** | The federated SHAP results, when the option was on. |
| **Holdout** (or **Optimized threshold**) | The holdout results and the optimized threshold, when these options were on. |
| **Client Datasets** | The statistics of each site's dataset. |

<figure><img src="../../.gitbook/assets/rw-results-dashboard.png" alt="The saved results dashboard"><figcaption><p>Saved real-world results, opened from the Explorer.</p></figcaption></figure>

## Using the final model

If **Save the final model** was on, the model is in `EXPERIMENTS/FL/Models/RealWorld/<model name>/`, with its `metadata.json`: features, target, decision threshold and training settings. See [Save the final model](3-post-training-options.md#save-the-final-model).

## What's next?

* Try other settings on the same sites: more rounds, another strategy, other features.
* Prepare a new experiment in [Simulation](../simulation/README.md), then start from its model with [transfer learning](build-the-scene/model.md#transfer-learning).
* Follow a complete study from simulation to the real world: [Mortality Prediction PoC](../../poc/README.md), or the shorter [Getting Started PoC](../../getting-started-poc/README.md).
