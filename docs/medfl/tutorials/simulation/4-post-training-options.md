---
description: Explain, calibrate, test and save the final model after training.
---

# 4. Post-training options

The **Post-training options** button, at the top right of the scene, opens the steps that run **after training**, for every configuration of the scene. They run in this order:

| # | Option | Default | Output |
| --- | --- | --- | --- |
| 1 | [Federated SHAP](#1-federated-shap) | Off | Feature explanations |
| 2 | [Threshold optimization](#2-threshold-optimization) | Off | An optimized decision threshold |
| 3 | [Holdout test](#3-holdout-test) | Off | Performance on unseen data |
| 4 | [Save the final model](#4-save-the-final-model) | **On** | A `.medflmodel` file |

<figure><img src="../../.gitbook/assets/sim-post-training.png" alt="The Post-training options panel"><figcaption><p>The Post-training options panel.</p></figcaption></figure>

Turn each option on with its switch. The badge on the button shows how many options are on. The options are saved with the scene.

If a setting is invalid, the button shows a red **!** and the panel lists the errors in red. The scene cannot run until they are fixed.

## 1. Federated SHAP

Explains the final model with **SHAP values**: how much each feature weighs in its predictions. The values are computed **on each client**, and only the results are sent to the server.

| Setting | Description | Default |
| --- | --- | --- |
| **Include client results** | Also show the SHAP values of each client. | On |
| **Advanced SHAP configuration** | Shows the settings below. | Off |
| **Explainer** | SHAP explainer. Keep `gradient`. | gradient |
| **Data split** | The client data to explain: `validation`, `train` or `test`. | validation |
| **Background size** | Rows used as SHAP background, per client. | 100 |
| **Explanation size** | Rows explained, per client. | 500 |
| **Minimum samples** | Clients with fewer rows send no results. | 10 |

## 2. Threshold optimization

A model predicts a probability; the **decision threshold** turns it into 0 or 1. By default it is 0.5. This option chooses a better threshold for the final model.

The threshold is chosen on the **learning set** of the Train nodes (their train, validation and test rows), never on the holdout data. It is stored with the saved model.

| Setting | Description |
| --- | --- |
| **thresholdCriterion** | **Youden's J** (default): the best balance of sensitivity and specificity. **Target sensitivity**: the highest threshold that reaches the sensitivity you set. |
| **targetSensitivity** | Only for Target sensitivity, between 0 and 1. Default 0.9. |

{% hint style="info" %}
Metrics measured on the learning set are optimistic, because the model was trained on these rows. Turn on the **holdout test** too, for an unbiased estimate.
{% endhint %}

## 3. Holdout test

Tests the final model on **holdout data**: rows never used for training. This gives the most reliable estimate of the model's performance. Binary classification only.

Choose where the test runs:

**Centralized: server-side test only** (default)
: The final model is tested on **one holdout file**, picked from `DATA/holdout`. The clients do not take part.
: **file**: the holdout CSV. Put your files in `DATA/holdout` to see them in the list. The app creates this folder when you open this option.

**Federated: client-side test, with the clients**
: Each client tests the final model on **its own holdout file**, set in the **Node_Holdout** field of its [Client node](build-the-scene/dataset-and-network.md#client-node). Only aggregate results are sent to the server. Clients without a holdout file are reported as missing.
: **minimumSamples**: clients with fewer usable holdout rows send no results. Default 10.
: **Include client results**: also show the results of each client. Default on.

**Decision threshold**
: **threshold**: a probability at or above it is predicted positive. Strictly between 0 and 1. Default 0.5.
: When **Threshold optimization** is on, the holdout test uses the optimized threshold instead, and this field is hidden.

The holdout files must have the same columns and the same binary target as the training data. Do not normalize them: the app applies the training normalization itself.

## 4. Save the final model

On by default. Saves the final model of each configuration, with its threshold, as a `.medflmodel` file in `EXPERIMENTS/FL/Models`.

| Setting | Description |
| --- | --- |
| **modelName** | The name of the file. Empty = an automatic name: `<scene>_config<N>_<date>_<time>`. With several configurations, `_config<N>` is added to your name. |

An existing file is never overwritten: the date and time are added to the new name.

A saved model can be reused as the starting point of a **real-world** experiment. See [Simulation vs real world](../../concepts/simulation-vs-real-world.md#from-simulation-to-the-real-world).

**Next:** [Run the experiment](5-run-the-experiment.md).
