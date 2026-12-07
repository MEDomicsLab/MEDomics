# 3. Running the Experiment

### Purpose

In this step, you launch the federated training, follow its progress and read the results window. At the end, you will have a federated model tested on the 3,255 holdout patients.

### Step 1: Launch the run

1. Click **Run** (top right of the scene).
2. A window lists the configurations of the scene. This PoC has **one configuration**: Dataset → Network → Model → FL Strategy. Check that the settings shown match the [summary table](2-build-the-scene.md#summary-of-the-settings), including the post-training options.

> 🖼️ **[IMAGE]** The "List of configurations to Run (1 configurations)" window, showing the configuration details and the post-training options summary.

3. Choose the MEDfl database file. For a first run, create a new one (for example `medfl_poc.db`).

> 🖼️ **[IMAGE]** The database selection pop-up, with a new database file being created.

4. Click **Run Pipeline**.

{% hint style="info" %}
**What is the database for?** In simulation mode, MEDfl stores the network, the clients, their datasets and the federated setup in a local SQLite database. You do not need to open it yourself: MEDomicsLab creates and fills it for you.
{% endhint %}

### Step 2: Follow the progress

A progress bar shows each step of the run:

1. Creating the network and the clients in the database.
2. Splitting each client's data into train, validation and test sets.
3. Federated training: **10 rounds**, each with the nine clients training for 10 local epochs.
4. Post-training: threshold optimization, holdout test and model saving.

> 🖼️ **[IMAGE]** The progress window during federated training, ideally while a round is in progress.

{% hint style="warning" %}
**Be patient.** All nine clients run on your computer, on the CPU. Depending on your machine, the run can take from a few minutes to more than <add the measured duration> minutes. Do not close MEDomicsLab while the run is in progress.
{% endhint %}

### Step 3: Open the results

When the run is finished, open the results of the configuration. The results window has several tabs.

> 🖼️ **[IMAGE]** The results window with its tabs visible.

#### Training and evaluation metrics

These tabs show the **loss**, **accuracy** and **AUC** of the global model over the 10 rounds.

> 🖼️ **[IMAGE]** The evaluation metrics tab: AUC and loss curves over the 10 rounds.

{% hint style="info" %}
**What to look for:** with transfer learning, the AUC is already high at round 1, because the model starts from the pretrained weights. The next rounds fine-tune it: the curves should be fairly flat or slowly improving, and the loss should not explode. A model trained from random weights would start much lower and climb over the rounds.
{% endhint %}

#### Client test results

This tab shows the metrics of the final model on the **local test set of each client** (AUC, accuracy, sensitivity, specificity, PPV, NPV, F1-score).

> 🖼️ **[IMAGE]** The client test results tab with the per-client metrics table.

Small differences between clients are expected: each hospital has its own patients. A client with much lower values may simply have fewer deceased patients in its test set.

#### Optimized threshold

This tab shows the threshold chosen by **Youden's J** on the learning set of the clients, and the sensitivity and specificity it gives.

> 🖼️ **[IMAGE]** The optimized threshold tab, showing the selected threshold and the Youden's J curve (or the sensitivity/specificity trade-off).

**Reference value:** the threshold selected in our run was **0.368**.

#### Holdout results

This is the most important tab: the performance of the final model on the **3,255 holdout patients**, who were never used for training.

> 🖼️ **[IMAGE]** The holdout results tab with the metrics table and the ROC curve.

Compare your values with the reference run:

| Metric | Reference value | Your value |
| --- | --- | --- |
| **AUC** | **0.792** | |
| Threshold (Youden's J) | 0.368 | |
| Accuracy | 0.709 | |
| Sensitivity | 0.714 | |
| Specificity | 0.708 | |
| PPV | 0.347 | |
| NPV | 0.919 | |
| F1-score | 0.467 | |

{% hint style="success" %}
**Your results are close to the reference** (AUC around 0.78–0.80)? Congratulations, you have trained your first federated model with transfer learning :clap:! Small differences are normal and come from the randomness of training.
{% endhint %}

{% hint style="warning" %}
**Your AUC is much lower (for example around 0.77 or below)?** Check that transfer learning was really active: the Model node must show **Activate Transfer Learning** with the `.pth` file selected. Without it, the network starts from random weights and reaches about 0.77 AUC in the same number of rounds.
{% endhint %}

#### How to read these metrics

| Metric | What it tells you in this PoC |
| --- | --- |
| **AUC** | How well the model ranks deceased patients above survivors, whatever the threshold. 0.5 is random, 1.0 is perfect. **Main metric of the PoC.** |
| **Sensitivity** | Share of deceased patients correctly detected. |
| **Specificity** | Share of survivors correctly identified. |
| **PPV** | When the model says "deceased", how often it is right. Low here because deceased patients are rare (17.8%). |
| **NPV** | When the model says "survived", how often it is right. High here for the same reason. |
| **F1-score** | Balance between PPV and sensitivity. |

### Step 4: Find the saved model

The final model is saved in `EXPERIMENTS/FL/Models` as `poc_fedavg_tl.medflmodel`. The file contains the model weights and its metadata: features, target, optimized threshold and training settings.

> 🖼️ **[IMAGE]** The workspace panel showing `EXPERIMENTS/FL/Models/poc_fedavg_tl.medflmodel`.

*Your model is trained and tested. Now let's see how it compares with the alternatives* :mag:*!*

{% content-ref url="4-results-analysis.md" %}
[4. Results Analysis & Discussion](4-results-analysis.md)
{% endcontent-ref %}
