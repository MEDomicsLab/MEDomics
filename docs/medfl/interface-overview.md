---
description: A tour of the main screens of the MEDfl app.
---

# Interface overview

This page shows the main parts of the MEDfl app: the workspace, the sidebar, the Home page, the MEDfl modes and the Settings page.

<figure><img src=".gitbook/assets/interface-overview.png" alt="The MEDfl app with the sidebar, the explorer and a MEDfl scene"><figcaption><p>The main window of the MEDfl app.</p></figcaption></figure>

## Choosing a workspace

When you open the app for the first time, the **Home** page asks you to choose a **workspace**: the folder where the app stores your data, scenes, experiments and results.

* Click **Set Workspace** and choose a folder. You can create a new empty folder for your MEDfl work.
* Next time, you can reopen one of your **recent workspaces** from the list under the button.

Once the workspace is set, the Home page shows its path, and the rest of the app becomes available.

<figure><img src=".gitbook/assets/home-set-workspace.png" alt="The Home page with the Set Workspace button"><figcaption><p>Choosing a workspace on the Home page.</p></figcaption></figure>

{% hint style="info" %}
The app creates its folders in the workspace by itself (for example `DATA` and `EXPERIMENTS`). See [Choose a workspace](installation.md#step-3-choose-a-workspace) for details.
{% endhint %}

## The sidebar

The sidebar on the left gives access to every part of the app:

| Icon | Name | What it does |
| --- | --- | --- |
| <i class="fa-house">:house:</i> | **Home** | Opens the Home page: workspace, app version and links to the documentation and video tutorials. |
| <i class="fa-folder-tree">:folder-tree:</i> | **Explorer** | Shows the files of the workspace. Use it to add data files, open scenes and find results. |
| <i class="fa-diagram-project">:diagram-project:</i> | **MEDfl** | Opens the two MEDfl modes: **Simulation** and **Real world** (see below). |
| <i class="fa-moon">:moon:</i> | **Dark/Light mode** | Switches between the dark and the light theme. |
| <i class="fa-gear">:gear:</i> | **Settings** | Opens the Settings page (see below). |

Hover over an icon to see its name.

## Opening MEDfl

There are two ways to open MEDfl from its sidebar icon:

* **Click** the MEDfl icon. Two smaller icons appear next to it, one for each mode:
  * <i class="fa-desktop">:desktop:</i> **Simulation**: build and run experiments on your computer, with one CSV file per client.
  * <i class="fa-globe">:globe:</i> **Real world**: build and run experiments on real sites connected by a Tailscale network.

  Click the mode you want.
* **Double-click** the MEDfl icon. A welcome page opens, where you choose the mode.

<figure><img src=".gitbook/assets/medfl-modes.png" alt="The MEDfl icon with the Simulation and Real world icons"><figcaption><p>The two MEDfl modes, opened from the sidebar.</p></figcaption></figure>

Not sure which mode to use? See [Simulation vs real world](concepts/simulation-vs-real-world.md).

## Tabs

Every page you open (a mode, a scene, the Settings...) opens in a **tab** at the top of the window. Click a tab to switch between pages, and close the ones you no longer need.

## The Settings page

Open **Settings** from the bottom of the sidebar. Use it to check that the app is ready and to set general options.

| Setting | What it is | What to check |
| --- | --- | --- |
| **Server status** | The app's internal server, which runs the experiments. | **Running** (green). If it shows *Stopped*, click **Start server**. |
| **Jupyter Notebook server status** | The server that opens notebooks (`.ipynb` files) from the Explorer. | **Running** to use notebooks. Start or stop it with its buttons. |
| **Python environment path** | The Python used to run MEDfl. | Filled in automatically by the first setup. Change it only if you know you need another environment. |
| **General seed for random number generation** | The seed used by every random operation (data splits, model initialization...). | Keep the same seed to reproduce an experiment. |
| **MongoDB status** | The database used by the app. | **Running** (green). If it shows *Stopped*, click **Start server**. |
| **Python bundled** | Whether the app's own Python environment is installed, and where. | **Yes**. Click **Show Python Packages** to list the installed packages and their versions. |

<figure><img src=".gitbook/assets/settings-page.png" alt="The Settings page"><figcaption><p>The Settings page when everything is ready.</p></figcaption></figure>

{% hint style="warning" %}
If the Python environment is missing, click **Install Python**, or **Show first setup modal** to run the first setup again.
{% endhint %}

## Next steps

You now know the main parts of the MEDfl app. Continue with:

* the [Tutorials](tutorials/README.md), to configure and run experiments step by step in **Simulation** and **Real world** modes;
* the [Mortality Prediction PoC](poc/README.md), a complete use case from simulation to the real world.
