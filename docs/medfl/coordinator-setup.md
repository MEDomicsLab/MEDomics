# Setting up the coordinator (real-world mode)

This guide prepares the **coordinator**: the computer that runs MEDomics and the federated server of a real-world study. At the end, the coordinator is connected to the study's private network and ready for client sites to connect.

You do not need to know programming. Every step is: **download, click, or run a script and answer its questions.**

> **Time needed:** about 45 minutes, most of it waiting for MEDomics to install its components at its first start.
>
> **Next guide:** once the coordinator is ready, connect the sites with [Connecting client sites](real-world-client-setup.md).

---

## How it works

| Part | Where | Role |
|---|---|---|
| **MEDomics** | Coordinator | You build and run the experiments in it. It waits for the sites to connect, makes their setup scripts, and starts the federated server during a training. |
| **Tailscale** | Coordinator and every site | A private, encrypted network between the coordinator and the sites, wherever they are. No router or hospital firewall needs to be changed. |
| **MEDfl agent** | Every site | Connects to MEDomics through Tailscale and trains on the site's data. Set up with the client guide. |

The sites connect to the coordinator on two ports, through Tailscale only:

| Port | Used for | Open when |
|---|---|---|
| **3000** | MEDomics: the sites connect to it, and download the agent from it during their setup | MEDomics is open |
| **8080** | The federated server: the sites send their model updates to it | During a training |

---

## What you need

- [ ] **A computer that stays on during the study:** Windows 10 or 11, macOS, or Linux (Ubuntu or Debian recommended). Not a laptop that you close or take away during a training.
- [ ] **An administrator account** on that computer.
- [ ] **Internet access.**
- [ ] **Free disk space** for MEDomics and its Python environment (several GB).
- [ ] **An email address** to create the study's Tailscale account (Google, Microsoft or GitHub accounts work too). The free plan is enough for a study.

---

## The files you will download

| File | What it does | Windows | macOS | Linux |
|---|---|---|---|---|
| **MEDomics installer** | Installs the application. | [MEDomics for Windows (.exe)](LINK_MEDOMICS_INSTALLER_WINDOWS) | [MEDomics for macOS (.dmg)](LINK_MEDOMICS_INSTALLER_MACOS) | [MEDomics for Linux (.deb)](LINK_MEDOMICS_INSTALLER_LINUX) |
| **Coordinator script** | Installs and connects Tailscale, opens the firewall to the sites, keeps the computer awake, and checks that everything is ready. Can be run again at any time to check. | [medfl_coordinator_windows.ps1](LINK_MEDFL_COORDINATOR_WINDOWS) | [medfl_coordinator_macos.sh](LINK_MEDFL_COORDINATOR_MACOS) | [medfl_coordinator_linux.sh](LINK_MEDFL_COORDINATOR_LINUX) |

---

## Step 1. Install MEDomics

### Windows

1. Download [the Windows installer](LINK_MEDOMICS_INSTALLER_WINDOWS).
2. Double-click it. If Windows shows *Windows protected your PC*, click **More info**, then **Run anyway**.
3. Follow the installer, then open **MEDomics** from the Start menu.

### macOS

1. Download [the macOS installer](LINK_MEDOMICS_INSTALLER_MACOS) and double-click it.
2. Drag **MEDomics** into the **Applications** folder.
3. Open MEDomics from Applications. If macOS refuses to open it, open **System Settings → Privacy & Security**, and click **Open Anyway** next to the MEDomics message.

### Linux

1. Download [the Linux installer](LINK_MEDOMICS_INSTALLER_LINUX).
2. Open a terminal in the download folder and type (with the exact file name):
   ```bash
   sudo apt install ./MEDomics-<version>-linux.deb
   ```
3. Open **MEDomics** from the applications menu.

### First start (all systems)

1. At its first start, MEDomics installs its components: its **Python environment** (with the MEDfl package) and **MongoDB**. Click **Install** if it asks, and wait until both bars are complete. This takes **10 to 30 minutes**. Keep the computer connected to the internet.
2. Choose a **workspace**: a folder where MEDomics keeps your data and experiments. Create a new empty folder, for example `Documents/MEDomics_study`.
3. Wait for the home page.

---

## Step 2. Create the study's Tailscale network

Do this once per study. Tailscale calls this network a **tailnet**. The coordinator and all the sites join the same tailnet.

1. Go to <https://login.tailscale.com/start>.
2. Sign up with the study's account (email, Google, Microsoft or GitHub).
3. Tailscale asks you to add a first device: you can skip it. The coordinator script (step 3) adds this computer.

> Use an account that the study team keeps for the whole study, not a personal account that may leave with someone. Every site will be a machine of this tailnet.

---

## Step 3. Run the coordinator script

Keep **MEDomics open** during this step: the script checks that the sites can reach it.

### Windows

1. Download [medfl_coordinator_windows.ps1](LINK_MEDFL_COORDINATOR_WINDOWS).
2. Right-click it, then click **Run with PowerShell**. Click **Yes** when Windows asks for administrator rights.
3. If a sign-in link appears, open it and sign in with the study's Tailscale account (step 2).
4. When it asks **Keep this PC awake while it is plugged in?**, press **Enter** (yes).

### macOS

1. Install **Tailscale** from <https://tailscale.com/download/mac>, open it once, and sign in with the study's account (step 2).
2. Download [medfl_coordinator_macos.sh](LINK_MEDFL_COORDINATOR_MACOS).
3. Open **Terminal** (Applications → Utilities), type `bash ` (with a space), drag the script into the window, and press **Enter**. Do not use `sudo`.
4. When it asks **Keep this Mac awake while it is plugged in?**, press **Enter** (yes), then type your password.
5. If macOS asks whether MEDomics may **accept incoming connections**, click **Allow**.

### Linux

1. Download [medfl_coordinator_linux.sh](LINK_MEDFL_COORDINATOR_LINUX).
2. Open a terminal in the download folder and type:
   ```bash
   sudo bash medfl_coordinator_linux.sh
   ```
3. If a sign-in link appears, open it and sign in with the study's Tailscale account (step 2).
4. When it asks **Keep this computer from going to sleep?**, press **Enter** (yes).

### What a successful run looks like

The script ends with three green lines:

```
[MEDfl] OK   Tailscale connected. Address of this PC in the study network: 100.x.y.z
[MEDfl] OK   Firewall: the sites can reach ports 3000 and 8080 (only from the Tailscale network).
[MEDfl] OK   MEDomics answers on the study network: the sites can download the agent and connect.
```

A yellow **!!** line says what to fix. Fix it, then run the script again.

---

## Step 4. Check the connection in MEDomics

1. In MEDomics, open the **Federated Learning** module and open a **real-world scene** (see [the module guide](federated-learning-module.md#real-world-scene)).
2. Click **Scripts** at the top of the scene. The **Network setup** window opens on the **Tailscale** tab.
3. Under **This computer**, check:
   - a green **Connected** badge, with the name and the Tailscale address of this computer;
   - the **Agent connection address**, for example `ws://100.x.y.z:3000/medfl/rw/ws/agent`.

The coordinator is now **listening**: any site set up with a script from this window can connect.

---

## Step 5. Let MEDomics create the join keys (recommended)

Without this step, each site operator must sign in to the tailnet themselves, so you must invite them first. With it, MEDomics puts a single-use join key in each setup script, and the site joins by itself.

You create one **OAuth client** in Tailscale and paste it into MEDomics.

**5.1. Add the sites' tag to the tailnet policy.**

1. Open the Tailscale admin console then access controls then json editor: <https://login.tailscale.com/admin/acls>.
2. In the policy file, add this block inside the outer `{ }`. If a `"tagOwners"` block already exists, add only the `"tag:medfl-client"` line to it.
   ```json
   "tagOwners": {
     "tag:medfl-client": ["autogroup:admin"]
   },
   ```
3. Click **Save**.

The new tag only names the sites' machines. It does not block anything.

**5.2. Create the OAuth client.**

1. In the admin console, open **Settings → OAuth clients → Generate OAuth client**.
2. Give it **write** access to:
   - **Devices: Core**, with the tag `tag:medfl-client`;
   - **Keys: Auth Keys**, with the tag `tag:medfl-client`.
3. Click **Generate**. Copy the **Client ID** and the **Client secret** (`tskey-client-…`). The secret is shown only once.

**5.3. Save it in MEDomics.**

1. In **Scripts → Network setup → Tailscale**, under **Tailscale API credentials**, choose **OAuth client (recommended)**.
2. Paste the client ID and the client secret, then click **Test and save**.
3. Two green lines appear: **Can list the machines** and **Can create join keys tagged tag:medfl-client**.

MEDomics stores the credentials encrypted on this computer.

> An **API access token** also works, but it expires after at most 90 days. The OAuth client does not expire.

---

## Step 6. Keep the coordinator connected for the whole study

1. **Disable the key expiry of the coordinator.** By default, Tailscale disconnects a machine after 180 days. In the admin console, open **Machines**, click **…** next to the coordinator, then **Disable key expiry**.
2. **Keep the same computer and account.** The setup scripts of the sites contain the Tailscale address of the coordinator (`100.x.y.z`) and the study's access key, which is created once and kept on this computer. Changing the coordinator computer means generating and running new setup scripts on every site.

---

## The coordinator is ready

You can now [connect the client sites](real-world-client-setup.md). For each client computer, generate its setup script in **Scripts → Network setup → Add a client site**.

**Before each working session:**

- [ ] The coordinator is on and awake, and nobody has logged out of it.
- [ ] Tailscale is connected (Tailscale icon in the taskbar or menu bar).
- [ ] MEDomics is open. The sites connect only while it is open.
- [ ] Not sure? Run the coordinator script again: it changes nothing that is already right, and ends with the green lines.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| The first start of MEDomics fails while installing Python or MongoDB | Check the internet connection and the free disk space, then restart MEDomics. It continues the installation. |
| The script says **"MEDomics is not open"** | Open MEDomics, wait for its home page, then run the script again. |
| The script says **"does not answer like MEDomics"** | Another program uses port 3000. Close it (or restart the computer), open MEDomics first, then run the script again. |
| The Tailscale tab shows **Tailscale is not installed** or **Stopped** | Run the coordinator script again, or open the Tailscale app and sign in, then click **Refresh**. |
| **The MEDfl server did not answer** in the Tailscale tab | Restart MEDomics. |
| **Test and save** shows *Cannot create join keys* | Check step 5.1 (the tag is in the policy) and step 5.2 (both accesses are **write**, with the tag `tag:medfl-client`). |
| *Can create join keys (untagged…)* | The policy has no `tag:medfl-client`: do step 5.1, then test again. |
| The sites stop at **"cannot reach the coordinator"** | On the coordinator: MEDomics open, Tailscale connected, and the coordinator script ends with the green lines. On a Windows coordinator, run the script again to recreate the firewall rule. |
| The sites connect, but the training never starts | Port 8080 is blocked: run the coordinator script again on the coordinator. In the **FL Strategy** node, keep the server address `0.0.0.0:8080`. |
| *Registration: refused by the coordinator* on the sites | The study's access key of this computer was deleted or the coordinator changed. Generate new setup scripts and run them on the sites. |

---

## Appendix: what is stored where on the coordinator

| What | Where |
|---|---|
| The MEDfl app's Python environment (with MEDfl) | `~/.medfl-app/python` (Windows: `C:\Users\<you>\.medfl-app\python`) |
| The study's access key (sent by the sites when they connect) | Windows: `%APPDATA%\MEDomics\medfl_agent_token` · macOS: `~/Library/Application Support/MEDomics/medfl_agent_token` · Linux: `~/.config/MEDomics/medfl_agent_token` |
| The Tailscale API credentials | Encrypted by MEDomics on this computer |
| Experiments and results | The workspace folder chosen at the first start |

> Do not delete the study's access key during a study: every site would be refused until it runs a new setup script.
