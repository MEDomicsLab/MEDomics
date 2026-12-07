# 4. Results Analysis & Discussion

### Purpose

A model is only useful if we know what to compare it with. In this page, you place your federated model next to the reference experiments of the MEDfl team:

* **centralized models**, trained as if all the data were in one place;
* **federated models without transfer learning**, trained from random weights;
* models using **other aggregation strategies** and **XGBoost**.

All the models below were tested on **the same holdout dataset** (3,255 patients, 17.8% mortality), so their results can be compared directly.

{% hint style="info" %}
You do not need to run these reference experiments yourself: their results are given here. If you want to reproduce some of them, the section [Going further](#going-further-try-it-yourself) explains how.
{% endhint %}

## Reference experiments

The experiments follow the data partitioning described in the [PoC overview](README.md#about-the-dataset):

| Model | Trained on | How |
| --- | --- | --- |
| Centralized NN (pretrained) | MIMIC P1 | Centralized, random initialization. **This is the model you received.** |
| Centralized NN fine-tuned | MIMIC P1 → P2 | The pretrained model, fine-tuned centrally on MIMIC P2. |
| Centralized NN full data | MIMIC P1 + P2 | Centralized, random initialization, on all the learning data. |
| Centralized XGBoost | MIMIC P1, then P1 + P2 | Centralized. |
| Federated NN, random init. | MIMIC P2, 9 clients | Same scene as yours, **transfer learning off**. |
| Federated NN + transfer learning | MIMIC P2, 9 clients | **Your experiment.** |
| Federated XGBoost | MIMIC P2, 9 clients | Bagging aggregation. |

## Overall holdout performance

The best value of each metric is in **bold**.

| Phase | Model | Training data | Initialization | Aggregation | Threshold | AUC | Accuracy | Sensitivity | Specificity | PPV | NPV | F1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centralized | NN | P1 | Random | – | 0.500 | 0.794 | 0.697 | 0.728 | 0.690 | 0.338 | **0.921** | 0.461 |
| Centralized | NN | P1 → P2 | Fine-tuned | – | 0.500 | 0.793 | 0.697 | 0.725 | 0.691 | 0.338 | 0.920 | 0.461 |
| Centralized | NN | P1 + P2 | Random | – | 0.500 | 0.788 | 0.722 | 0.694 | 0.728 | 0.356 | 0.916 | 0.471 |
| Centralized | XGBoost | P1 | – | – | 0.500 | 0.796 | 0.733 | 0.676 | 0.746 | 0.366 | 0.914 | 0.475 |
| Centralized | XGBoost | P1 + P2 | – | – | 0.500 | **0.800** | **0.742** | 0.668 | **0.758** | **0.375** | 0.913 | **0.480** |
| Federated | NN | P2 (9 clients) | Random | FedAvg | 0.409 | 0.770 | 0.714 | 0.671 | 0.724 | 0.345 | 0.910 | 0.456 |
| **Federated** | **NN** | **P2 (9 clients)** | **Transfer learning** | **FedAvg** | **0.368** | **0.792** | 0.709 | 0.714 | 0.708 | 0.347 | 0.919 | 0.467 |
| Federated | XGBoost | P2 (9 clients) | – | Bagging | 0.157 | 0.779 | 0.696 | 0.723 | 0.690 | 0.336 | 0.920 | 0.459 |

> 🖼️ **[IMAGE]** (Optional) A bar chart of the holdout AUC of each model in the table, with the federated NN + transfer learning bar highlighted.

{% hint style="info" %}
**About the threshold column.** The centralized models use the default threshold of 0.5. The federated models use the threshold optimized by MEDfl with Youden's J. The **AUC does not depend on the threshold**, which is why it is the metric used to compare all the models. The other metrics (accuracy, sensitivity, …) change with the threshold and should be compared with care.
{% endhint %}

### What do these results tell us?

**1. Transfer learning makes a clear difference in federated learning.**
With the same nine clients, the same rounds and the same settings, starting from the pretrained model raises the holdout AUC from **0.770** to **0.792** (**+0.022**).

**2. The federated model with transfer learning matches the centralized models.**
Its AUC (**0.792**) is practically the same as the pretrained centralized model (0.794) and the centrally fine-tuned model (0.793). The difference is that the federated model was improved with MIMIC P2 **without ever gathering the P2 data in one place**.

**3. More centralized data did not help much here.**
Training on all the learning data (P1 + P2) gives 0.788 for the neural network and 0.800 for XGBoost, very close to training on P1 only. On this task, the models seem to have already learned most of what the data can teach them.

**4. XGBoost is slightly ahead, overall.**
The best AUC (0.800) is reached by centralized XGBoost on all the data. The differences between all the good models remain small (about 0.01 AUC).

## Effect of transfer learning across aggregation strategies

The benefit of transfer learning is not specific to FedAvg. The MEDfl team repeated the federated experiment with four aggregation algorithms, with and without the pretrained model:

| Aggregation | Random init. | Transfer learning | Δ AUC |
| --- | --- | --- | --- |
| **FedAvg** | 0.770 | **0.792** | +0.022 |
| FedAdam | 0.759 | **0.772** | +0.013 |
| FedOpt | 0.760 | **0.791** | +0.031 |
| FedYogi | 0.757 | **0.786** | +0.029 |

> 🖼️ **[IMAGE]** (Optional) A grouped bar chart: for each aggregation algorithm, the AUC with random initialization next to the AUC with transfer learning.

Transfer learning improves the AUC with **every** strategy, by +0.013 to +0.031. FedAvg with transfer learning gives the best AUC overall, which is why this PoC uses it.

## Is the difference real? A statistical analysis

A difference of 0.02 AUC can look small. Is it real, or could it be due to chance in the holdout sample? To answer this question, the MEDfl team ran a dedicated statistical study comparing the AUCs with the **paired DeLong test**.

{% hint style="warning" %}
**This study used its own training run.** The federated models of the statistical study were trained with a slightly different configuration: learning rate **0.01** and **1** local epoch per round (instead of 0.001 and 10 epochs in this PoC). The conclusions are the same, but the numbers differ slightly from the tables above.
{% endhint %}

### Method in brief

* **Paired DeLong test.** All the models are tested on the same holdout patients, so their predictions are correlated. The paired DeLong test takes this into account when comparing two AUCs.
* **Holm correction.** Nine comparisons were made. The Holm correction adjusts the p-values to avoid finding a "significant" difference by chance. A difference is significant when the adjusted p-value is below 0.05.
* **Practical equivalence.** A non-significant difference does not prove that two models are equivalent. Two models were considered **practically equivalent** when the 90% confidence interval of their AUC difference was entirely within **±0.02 AUC**.

### Results

| Comparison | Δ AUC | 95% CI | Holm-adjusted *p* | Significant | Equivalent |
| --- | --- | --- | --- | --- | --- |
| **FedAvg + TL vs FedAvg without TL** | **+0.0274** | [+0.0150, +0.0397] | **< 0.001** | **Yes** | No |
| FedAvg + TL vs pretrained NN | +0.0006 | [−0.0022, +0.0034] | 1.000 | No | **Yes** |
| FedAvg without TL vs pretrained NN | −0.0268 | [−0.0397, −0.0139] | < 0.001 | Yes | No |
| Centralized fine-tuning vs pretrained NN | +0.0016 | [+0.0006, +0.0027] | 0.019 | Yes | Yes |
| **FedAvg + TL vs centralized fine-tuning** | −0.0010 | [−0.0036, +0.0015] | 1.000 | No | **Yes** |
| NN full data vs NN pretrained | −0.0038 | [−0.0101, +0.0024] | 0.925 | No | Yes |
| XGBoost full data vs XGBoost P1 | +0.0029 | [−0.0031, +0.0090] | 1.000 | No | Yes |
| XGBoost P1 vs NN pretrained | +0.0048 | [−0.0019, +0.0115] | 0.791 | No | Yes |
| XGBoost full data vs NN full data | +0.0116 | [+0.0054, +0.0178] | 0.002 | Yes | Yes |

> 🖼️ **[IMAGE]** The statistical comparison figure (`auc_comparison.png`): (A) ROC curves of the pretrained centralized NN and of the federated NNs with and without transfer learning; (B) holdout AUC of each model with its 95% DeLong confidence interval; (C) pairwise AUC differences with 95% CIs and Holm-adjusted p-values, with the ±0.02 equivalence margin shaded.

### Interpretation

**Transfer learning significantly improves federated learning.**
In the statistical study, the AUC went from 0.7650 without transfer learning to 0.7924 with it (Δ = +0.0274, p < 0.001). Since the initialization was the only difference between the two runs, the improvement comes from starting from the pretrained model.

**Federated transfer learning preserves the pretrained model's performance.**
The federated model with transfer learning and the pretrained centralized model are practically equivalent (Δ = +0.0006). In contrast, the federated model trained from random weights is significantly worse than the pretrained model (Δ = −0.0268).

**Federated transfer learning is as good as centralized fine-tuning.**
Fine-tuning the pretrained model centrally on MIMIC P2 or fine-tuning it with federated learning gives practically equivalent results (Δ = −0.0010). This is the key result for MEDfl: **the same performance is reached without centralizing the MIMIC P2 data.**

**Statistically significant does not mean practically important.**
XGBoost on the full data is significantly better than the neural network on the full data (Δ = +0.0116, p = 0.002), yet the two are also practically equivalent: the difference is real, but smaller than the ±0.02 margin.

## Why optimizing the threshold matters

In the statistical study, the metrics were first computed with the default threshold of 0.5. At that threshold, both federated models had **high accuracy but low sensitivity** (0.56 with transfer learning, 0.48 without): they missed about half of the deceased patients. Accuracy looked good only because most patients survive.

MEDfl's threshold optimization (Youden's J on the clients' validation data) selected much lower thresholds:

| Model | Default threshold | Optimized threshold |
| --- | --- | --- |
| FedAvg + TL | 0.500 | 0.365 |
| FedAvg without TL | 0.500 | 0.358 |

With the optimized threshold, sensitivity and specificity are balanced (in your run, about 0.71 each). On imbalanced medical data, **always look at the sensitivity and specificity, not only at the accuracy.**

## Key takeaways

| Question | Answer |
| --- | --- |
| Does transfer learning improve federated learning? | **Yes.** +0.022 AUC in this PoC configuration, +0.027 in the statistical study (p < 0.001). It helps with every aggregation strategy tested. |
| Does federated transfer learning keep the pretrained model's performance? | **Yes**, within the ±0.02 equivalence margin. |
| Can federated learning match centralized fine-tuning? | **Yes.** Both are practically equivalent, without centralizing the data. |
| Does more centralized data improve the AUC? | Not significantly, for either the NN or XGBoost, in these experiments. |
| Is XGBoost better than the neural network? | Slightly (+0.012 AUC on the full data): significant, but within the equivalence margin. |

## Limitations

Keep these limitations in mind when interpreting the results:

* **Limited training budget.** The federated models were trained for only 10 rounds. With more rounds, the randomly initialized model might catch up. The results show that transfer learning helps **under this budget**; they do not show that random initialization can never reach the same performance.
* **Same data source.** The pretrained model and the federated clients all come from MIMIC. Between truly independent hospitals, with different patient populations, the benefit of transfer learning could differ.
* **Training variability.** The confidence intervals reflect the uncertainty of the holdout sample, not the variability between training runs (random seeds, different client partitions). Repeating the experiments with several seeds would give a more complete picture.
* **Equivalence margin.** The ±0.02 AUC margin is an operational choice. Its clinical relevance depends on the intended use, and equivalence in AUC does not imply equivalence in calibration or clinical utility.
* **Simulation.** These results come from MEDfl's simulation mode. Real-world deployments add network and infrastructure constraints (see the [real-world page](6-real-world.md)).

## Going further: try it yourself

The scene you built is a good starting point for your own experiments:

* **Without transfer learning.** In the Model node, choose **Deactivate Transfer Learning** and **MEDfl custom model**, with 2 layers, hidden size 64, SGD and learning rate 0.001. Compare the AUC with your first run.
* **Another aggregation strategy.** Duplicate the FL Strategy node and choose `FedAdam`, `FedOpt` or `FedYogi`. Each path becomes a separate configuration, and **Run** trains them one after the other so you can compare them.
* **Federated XGBoost.** Add a second Model node set to **XGBoost** (bagging mode).

> 🖼️ **[IMAGE]** A scene with one Model node connected to four FL Strategy nodes (FedAvg, FedAdam, FedOpt, FedYogi), and the Run window listing four configurations.

*Next: what happens to these results when we add differential privacy?* :lock:

{% content-ref url="5-differential-privacy.md" %}
[5. Differential Privacy (Optional)](5-differential-privacy.md)
{% endcontent-ref %}
