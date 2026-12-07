# Installing the MEDfl app

This guide installs the **MEDfl app** on your computer and checks that it is ready for federated learning experiments.

You do not need to know programming. You download an installer, run it, and let the app install its own components at its first start.

> **Time needed:** about 5 minutes of work, then 10 to 30 minutes of automatic installation at the first start.

---

## Do you need to install the MEDfl app?

| You are... | Install the MEDfl app? |
|---|---|
| Preparing or running **simulation** experiments | **Yes.** Follow this guide. |
| The **coordinator** of a real-world study | **Yes.** Follow this guide, then [Setting up the coordinator](coordinator-setup.md). |
| A **site operator** (a client computer with a site's data) | **No.** A client computer does not need the MEDfl app. Go directly to [Connecting client sites](real-world-client-setup.md). |

---

## What you need

- [ ] **Windows 10 or 11**, **macOS**, or **Linux** (Ubuntu 20.04, 22.04 or 24.04).
- [ ] **An administrator account** on the computer. On Linux, an account that can use `sudo`.
- [ ] **Internet access** during the installation and the first start.
- [ ] **Free disk space:** about 10 GB for the app, its Python environment and its database, plus the space for your data.

---

## Step 1. Download and install the MEDfl app

### Windows

1. Download [the Windows installer](LINK_MEDFL_APP_INSTALLER_WINDOWS).
2. Double-click it. If Windows shows *Windows protected your PC*, click **More info**, then **Run anyway**.
3. Follow the installer, then open the **MEDfl app** from the Start menu.

### macOS

1. Download [the macOS installer](LINK_MEDFL_APP_INSTALLER_MACOS) and double-click it.
2. Drag the **MEDfl app** into the **Applications** folder.
3. Open the MEDfl app from Applications. If macOS refuses to open it, open **System Settings → Privacy & Security**, and click **Open Anyway** next to the MEDfl app message.

### Linux

1. Download [the Linux installer](LINK_MEDFL_APP_INSTALLER_LINUX) (`.deb` file).
2. Open a terminal in the download folder and type (with the exact file name):
   ```bash
   sudo apt install ./<installer-file-name>.deb
   ```
3. Open the **MEDfl app** from the applications menu.

> 🖼️ **[IMAGE]** The MEDfl app icon in the Start menu / Applications folder.

---

## Step 2. Let the first start install the components

At its first start, the MEDfl app opens a **first setup** window. It installs two components:

| Component | What it is for |
|---|---|
| **Python environment** (with the **MEDfl** package) | Runs the training, the evaluation and the post-training options. |
| **MongoDB** | The local database where the app keeps your datasets and results. |

1. Make sure the computer is connected to the internet.
2. Click **Start setup**.
3. Wait until the **MongoDB Installation** and **Python Installation** bars are both complete. This takes **10 to 30 minutes**, depending on the computer and the connection.
4. Click **Close**.

> 🖼️ **[IMAGE]** The first setup window with the **Start setup** button.

> 🖼️ **[IMAGE]** The first setup window during the installation, with the MongoDB and Python progress bars.

{% hint style="warning" %}
**Do not close the app during the first setup.** If it was interrupted, reopen the app: it detects what is missing and installs it again. You can also restart it from **Settings → Show first setup modal**.
{% endhint %}

{% hint style="info" %}
**macOS:** the app installs MongoDB with **Homebrew**. If Homebrew is not on the computer, the app installs it first, and macOS may ask for your password in a terminal window.
{% endhint %}

---

## Step 3. Choose a workspace

The **workspace** is the folder where the MEDfl app keeps your data, scenes and results.

1. On the home page, click **Set Workspace**.
2. Create a new empty folder, for example `Documents/MEDfl_workspace`, and select it.
3. Wait for the home page to load the workspace.

> 🖼️ **[IMAGE]** The home page with the **Set Workspace** button.

The next time you open the app, you can pick the same folder from **Or open a recent workspace**.

{% hint style="info" %}
Put your CSV files in the **`DATA`** folder of the workspace. They then appear in the app and can be used in the **Dataset** node.
{% endhint %}

---

## Step 4. Check that everything is ready

Open the **Settings** page and check the following:

| Setting | What you should see |
|---|---|
| **Server status** | **Running** (green). This is the server that runs the MEDfl experiments. |
| **MongoDB status** | **Running** (green). |
| **Python bundled** | **Yes**, with the path of the Python environment installed by the app. |
| **Python environment path** | The same path as above. |
| **Python packages** | The list contains **MEDfl**. Note its version: in a real-world study, every site must use the same one. |

> 🖼️ **[IMAGE]** The Settings page with the server status, MongoDB status and Python environment highlighted.

> 🖼️ **[IMAGE]** The Python packages list with the MEDfl line highlighted.

If one of the statuses is **Stopped**, click its **Start server** button.

Finally, go back to the home page, click the **Federated Learning module (MEDfl)** icon, and check that you can open **Simulation mode**.

> 🖼️ **[IMAGE]** The mode selection window with **Simulation mode** and **Real-world mode**.

---

## The MEDfl app is ready

You can now:

- **Try MEDfl with a complete example:** follow the [Mortality Prediction PoC](poc/README.md).
- **Discover the module:** read [Federated Learning Module (MEDfl)](federated-learning-module.md).
- **Run a real-world study:** continue with [Setting up the coordinator](coordinator-setup.md).

---

## Updating the MEDfl app

1. Download the installer of the new version (see [Step 1](#step-1-download-and-install-the-medfl-app)) and install it over the old one. Your workspaces are kept.
2. Open the app. If the new version needs new Python packages, it installs them at its start: wait until it is done.
3. In **Settings → Python packages**, check the new **MEDfl** version.

{% hint style="warning" %}
**Real-world studies:** all the sites of a training must use the **same MEDfl version** as the coordinator. After updating the coordinator, update the sites as described in [Reusing installed sites](reconnect-sites.md#when-a-new-medfl-version-is-published).
{% endhint %}

---

## Troubleshooting

| Problem | What to do |
|---|---|
| The first setup stops or shows an error. | Check the internet connection, then reopen the app or click **Settings → Show first setup modal** to run it again. |
| **Server status** stays **Stopped**. | Click **Start server**. If it stops again, restart the app. |
| **MongoDB status** stays **Stopped**. | Click its **Start server** button. If MongoDB is not installed, run the first setup again. |
| **Python bundled: No** in Settings. | Click **Install Python** and wait for the installation to finish. |
| **MEDfl** is missing from the Python packages. | Run the first setup again from **Settings → Show first setup modal**. |
| Linux: MongoDB does not install. | Check that the system is Ubuntu 20.04, 22.04 or 24.04 (x86_64), or 20.04 / 22.04 (ARM). |
| Your CSV files do not appear in the app. | Check that they are in the `DATA` folder of the **current** workspace, then reload the workspace. |

---

## Appendix: where the files are

| What | Windows | macOS and Linux |
|---|---|---|
| Python environment (with MEDfl) | `%USERPROFILE%\.medfl-app\python` | `~/.medfl-app/python` |
| MongoDB (Linux) | | `~/.medfl-app/mongodb` |
| Your data, scenes and results | The workspace folder you chose | The workspace folder you chose |
