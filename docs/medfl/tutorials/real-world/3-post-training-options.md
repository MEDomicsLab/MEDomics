---
description: Explain, calibrate, test and save the final model after training on the sites.
---

# 3. Post-training options

The **Post-training options** button, at the top right of the scene, opens the steps that run **after the last federated round**, for every configuration of the scene. They are the same as in [simulation](../simulation/4-post-training-options.md), with one big difference: **everything that needs data runs on the sites**, and only summary numbers are sent to the coordinator.

| # | Option | Default | Runs on | Output |
| --- | --- | --- | --- | --- |
| 1 | [Federated SHAP](#federated-shap) | Off | The sites | Feature explanations |
| 2 | [Threshold optimization](#threshold-optimization) | Off | The sites | An optimized decision threshold |
| 3 | [Holdout test](#holdout-test) | Off | The sites | Performance on unseen data |
| 4 | [Save the final model](#save-the-final-model) | **Off** | The coordinator | A model folder with its `metadata.json` |

<figure><img src="../../.gitbook/assets/rw-post-training.png" alt="The real-world Post-training options panel"><figcaption><p>The real-world Post-training options panel.</p></figcaption></figure>

Turn each option on with its switch. The badge on the button shows how many options are on. The options are saved with the scene. If a setting is invalid, the panel lists the errors in red and the scene cannot run.

{% hint style="warning" %}
**Save the final model is off by default** in real-world mode. Turn it on if you want to keep the model.
{% endhint %}

## Federated SHAP

Explains the final model with **SHAP values**: how much each feature weighs in its predictions. Each site computes the SHAP values on its own data and sends only the results.

The settings are the same as in simulation: **Include client results**, and in the advanced configuration the explainer, the data split, the background size, the explanation size and the minimum samples. See [Federated SHAP](../simulation/4-post-training-options.md#1-federated-shap).

## Threshold optimization

Chooses a better **decision threshold** than 0.5 for the final model. The threshold is chosen on the **learning set of the sites** (their train, validation and test rows), never on the holdout data.

| Setting | Description |
| --- | --- |
| **thresholdCriterion** | **Youden's J** (default): the best balance of sensitivity and specificity. **Target sensitivity**: the highest threshold that reaches the sensitivity you set. |
| **targetSensitivity** | Only for Target sensitivity, between 0 and 1. Default 0.9. |

The sites send only aggregate numbers to choose the threshold, never their predictions row by row. Threshold optimization needs a recent MEDfl version on the coordinator and on the sites.

## Holdout test

Tests the final model on **holdout data**: rows never used for training. Binary classification only.

In real-world mode, the test is always **federated**: each site tests the model on **its own holdout file**, in its `data` folder next to `dataset.csv`, and sends only aggregate numbers. The coordinator pools them into one result, exactly like the federated holdout test of the simulation (see [How the test is done](../simulation/6-analyse-the-results.md#how-the-test-is-done)).

| Setting | Description | Default |
| --- | --- | --- |
| **holdoutFileName** | The name of the holdout file on each site. It must be the same on every site. | holdout.csv |
| **threshold** | A probability at or above it is predicted positive. Hidden when **Threshold optimization** is on: the optimized threshold is used instead. | 0.5 |
| **minimumSamples** | Sites with fewer usable holdout rows send no results (privacy safeguard). | 10 |
| **Include client results** | Also show the results of each site. | On |

Sites without the holdout file are reported as **missing**. The [network check](build-the-scene/fl-network.md#reading-the-check) shows in advance which sites have it.

## Save the final model

Saves the final global model of each configuration (the model of the last round) on the coordinator, in a folder of `EXPERIMENTS/FL/Models/RealWorld/`:

```
EXPERIMENTS/FL/Models/RealWorld/<model name>/
├── round_<N>_final_model.npz   ← neural network (or .ubj for XGBoost)
└── metadata.json               ← features, target, threshold, training settings
```

| Setting | Description |
| --- | --- |
| **modelName** | The name of the folder. Empty = an automatic name: `<scene>_config<N>_<date>_<time>`. With several configurations, `_config<N>` is added to your name. |

An existing folder is never overwritten: the date and time are added to the new name. When threshold optimization is on, `metadata.json` records the optimized threshold.

{% hint style="info" %}
**A real-world model has no shared scaler.** The sites trained it on their data as it is (unless you used transfer learning, whose preprocessing is recorded). `metadata.json` records this, so the model can be applied the same way later.
{% endhint %}

**Next:** [Run the experiment](4-run-the-experiment.md).
