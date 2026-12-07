# 5. Differential Privacy (Optional)

### Purpose

In federated learning, the patients' data never leaves the hospitals. However, the **model updates** sent to the server can still leak information about individual patients in some cases. **Differential privacy (DP)** adds controlled noise during training so that the final model reveals almost nothing about any single patient.

This protection has a cost: the noise makes the model less accurate. In this optional page, you will rerun your experiment with differential privacy and measure that **privacy–performance trade-off**.

{% hint style="info" %}
This page reuses the scene of [step 2](2-build-the-scene.md). Make sure you completed it first.
{% endhint %}

### Understanding the privacy settings

MEDfl applies differential privacy on the client side during local training (DP-SGD): each client clips its gradients and adds random noise to them. Three settings control it:

| Setting | Meaning | Value in this PoC |
| --- | --- | --- |
| **Epsilon ε** | The privacy budget. **Smaller ε = stronger privacy = more noise.** | 5, then 2, then 0.5 |
| **Delta δ** | The probability that the privacy guarantee does not hold. Keep it very small. | `0.00001` (10⁻⁵) |
| **Max grad norm** | The maximum size of each gradient before noise is added (clipping). | `1.0` |

{% hint style="info" %}
**How to read ε?** There is no universal "safe" value, but as a rule of thumb, ε around 1 or below gives strong guarantees, while values around 5 to 10 give weaker but still meaningful protection.
{% endhint %}

### Step 1: Prepare the scene

1. Open the scene `MEDfl_PoC_FedAvg_TL` and save a copy as `MEDfl_PoC_FedAvg_TL_DP`.
2. In **Post-training options**, change the **Model name** to `poc_fedavg_tl_dp_eps5`, so that the model of your first run is not overwritten.

All the other settings stay **exactly the same** as in your first run: same clients, same model, same FedAvg strategy, same post-training options. Only the privacy settings change, so that the effect of differential privacy can be isolated.

### Step 2: Activate differential privacy

1. Click the **Network** node to open its sub-scene.
2. In the **Server** node, set **Differential privacy** to `Activate`.
3. Set the privacy settings:

| Setting | Value |
| --- | --- |
| **Epsilon ε** | `5` |
| **Delta δ** | `0.00001` |
| **Max grad norm** | `1.0` |

> 🖼️ **[IMAGE]** The Server node with Differential privacy = Activate, Epsilon ε = 5, Delta δ = 0.00001 and Max grad norm = 1.0.

4. Go back to the main scene and **save** it.

### Step 3: Run and repeat for each privacy budget

1. Click **Run**, then **Run Pipeline**, as in [step 3](3-run-the-experiment.md).
2. When the run is finished, note the holdout AUC and the optimized threshold.
3. Repeat with **Epsilon ε = 2**, then **Epsilon ε = 0.5**. Change the model name each time (`poc_fedavg_tl_dp_eps2`, `poc_fedavg_tl_dp_eps05`).

{% hint style="warning" %}
**Runs with differential privacy are slower** than without, because each client clips and adds noise to its gradients at every training step.
{% endhint %}

### Step 4: Compare with the reference results

Fill in your results next to the reference values:

| Configuration | ε | δ | Max grad norm | Threshold | Reference AUC | Your AUC |
| --- | --- | --- | --- | --- | --- | --- |
| FedAvg + TL, **no DP** | – | – | – | 0.368 | **0.792** | |
| FedAvg + TL, DP | 5 | 10⁻⁵ | 1.0 | 0.028 | 0.783 | |
| FedAvg + TL, DP | 2 | 10⁻⁵ | 1.0 | 0.019 | 0.777 | |
| FedAvg + TL, DP | 0.5 | 10⁻⁵ | 1.0 | 0.003 | 0.662 | |

The other holdout metrics of the reference runs, with the optimized threshold:

| ε | AUC | Accuracy | Sensitivity | Specificity | PPV | NPV | F1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| No DP | 0.792 | 0.709 | 0.714 | 0.708 | 0.347 | 0.919 | 0.467 |
| 5 | 0.783 | 0.750 | 0.632 | 0.775 | 0.379 | 0.906 | 0.474 |
| 2 | 0.777 | 0.730 | 0.656 | 0.746 | 0.360 | 0.909 | 0.465 |
| 0.5 | 0.662 | 0.599 | 0.654 | 0.587 | 0.256 | 0.887 | 0.368 |

> 🖼️ **[IMAGE]** The privacy–performance trade-off figure (`dp_privacy_tradeoff.pdf`, exported as PNG): holdout AUC of the pretrained FedAvg neural network as ε decreases, with the no-DP AUC as a reference line. Caption: "Smaller values of ε correspond to stronger privacy guarantees."

### Interpreting the results

**Moderate privacy costs little.**
With ε = 5, the AUC drops from 0.792 to **0.783** (−0.009), and with ε = 2 to **0.777** (−0.015). The model stays close to the non-private one, while each patient's contribution is now protected.

**Strong privacy costs a lot.**
With ε = 0.5, the AUC falls to **0.662** (−0.130). At this level, the noise added during training is so large that the model loses much of its ability to distinguish deceased patients from survivors.

**The thresholds become very low.**
The thresholds chosen by Youden's J drop to 0.028, 0.019 and 0.003. The noise and clipping of DP training appear to compress the predicted probabilities toward low values, so the threshold that best separates the two classes moves down too. This is a good illustration of why the threshold must be **optimized for each model** instead of being kept at 0.5: at 0.5, these models would detect almost no deceased patient.

{% hint style="success" %}
**Key takeaway:** differential privacy is a trade-off, not a free option. In this PoC, a budget of **ε = 2 to 5** keeps the AUC within about 0.015 of the non-private model, while **ε = 0.5** makes the model much less useful. The right value depends on the privacy requirements of your study and on the performance you need.
{% endhint %}

*Ready to leave the simulation and train on real computers?* :earth_americas:

{% content-ref url="6-real-world.md" %}
[6. Real-World Deployment (Optional)](6-real-world.md)
{% endcontent-ref %}
