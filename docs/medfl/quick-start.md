---
description: Install the MEDfl app and get it ready for your first experiment.
---

# Quick start

There are two ways to install the MEDfl app. Choose the one that fits you:

| | **Installer** (recommended) | **From the source code** |
| --- | --- | --- |
| **For** | Researchers, study coordinators, anyone who wants to use the app | Developers who want to modify the app or contribute |
| **You need** | An administrator account and internet access | Git, Node.js, Go and some command-line experience |
| **Time** | About 5 minutes, then 10–30 minutes of automatic setup | About 30–60 minutes |
| **Guide** | [Install with the installer](installation.md) | [Install from the source code](install-from-source.md) |

{% hint style="info" %}
**Site operators do not need the MEDfl app.** In a real-world study, only the coordinator installs the app. Computers that hold a site's data only run a small client script: see [Connecting client sites](real-world-client-setup.md).
{% endhint %}

## Overview of the installation

Both ways follow the same steps:

1. **Install the app**, with the installer or from the source code.
2. **Let the first setup install the components.** At its first start, the app installs its own Python environment (with the MEDfl package) and the MongoDB database. Click **Start setup** and wait.
3. **Choose a workspace**, the folder where the app keeps your data, experiments and results.
4. **Check that everything is ready** in **Settings**: the Python environment, MongoDB and the Jupyter server.

## What's next?

Once the app is installed:

* Discover the main screens in [Interface overview](interface-overview.md).
* Run your first simulation in [Tutorials → Simulation](tutorials/simulation/README.md).
* Follow a complete use case in [Mortality Prediction PoC](poc/README.md).
