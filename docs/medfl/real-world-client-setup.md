# Connecting client sites (real-world mode)

This guide connects one or more **client sites** to a MEDfl study. A site is one dataset that takes part in the training, for example one hospital. One computer can hold one site or several.

You do not need to know programming. Every step is: **download a script, run it, answer its questions.**

There are two roles. The same person can have both.

- **Coordinator:** the person who runs MEDomicsLab and the study.
- **Site operator:** the person who sets up a client computer with the site's data.

> **Before this guide:** the coordinator must be ready. See [Setting up the coordinator](coordinator-setup.md).

> **Time needed:** about 15 minutes of work per computer. Then the first start of each site installs MEDfl by itself, which takes 10 to 20 minutes.

---

## What you need

**The coordinator:**

- [ ] MEDomicsLab open, with **Network setup → Tailscale** showing *Connected*.
- [ ] MEDomicsLab **kept open** during the whole setup and the experiments. The sites connect to it.

**Each client computer:**

- [ ] Windows 10 or 11, macOS, or Linux (Ubuntu or Debian recommended).
- [ ] An administrator account. On Linux, an account that can use `sudo`.
- [ ] Internet access during the setup.
- [ ] About **7 GB of free disk space per site**.
- [ ] For each site, its data files in CSV format:
  - `dataset.csv`: the training data (required). Every site must have the same columns and the same 0/1 target column.
  - `holdout.csv`: test data never used for training, with the same columns (optional, only for the holdout test).

---

## The files you will download

The scripts do the work for you. Download only the ones for your system.

| File | What it does | Windows | macOS | Linux |
|---|---|---|---|---|
| **Setup script** | Joins the study network and installs the first site. Made by MEDomicsLab for each computer. | from the coordinator | from the coordinator | from the coordinator |
| **Sites script** | Adds the other sites of the computer, installs the client app, opens the data folders, starts the sites. | [medfl_sites_windows.ps1](LINK_MEDFL_SITES_WINDOWS) | [medfl_sites_macos.sh](LINK_MEDFL_SITES_MACOS) | [medfl_sites_linux.sh](LINK_MEDFL_SITES_LINUX) |
| **Client app** | Shows one window per site, with its status and logs. Recommended on Windows. | [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) | [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) | [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) |
| **Status script** | Shows whether each site is running, has its data, and is connected. Changes nothing. | [medfl_status_windows.ps1](LINK_MEDFL_STATUS_WINDOWS) | [medfl_status_macos.sh](LINK_MEDFL_STATUS_MACOS) | [medfl_status_linux.sh](LINK_MEDFL_STATUS_LINUX) |
| **Remove script** | Removes one site, or all the sites, from the computer. | [medfl_remove_site_windows.ps1](LINK_MEDFL_REMOVE_WINDOWS) | [medfl_remove_site_macos.sh](LINK_MEDFL_REMOVE_MACOS) | [medfl_remove_site_linux.sh](LINK_MEDFL_REMOVE_LINUX) |

> **Put all the downloaded files in the same folder**, for example `Downloads\medfl_setup` on Windows or `Downloads/medfl_setup` on macOS and Linux. The sites script finds the client app only if it is in the same folder.

---

## Part 1. Create the setup script (coordinator)

Do this once **per client computer**.

1. In MEDomicsLab, open **Network setup → Add a client site**.
2. **Site name:** the name of the computer's **first** site, for example `hospital-01`. Use letters, digits and `-` only. MEDomicsLab refuses a name that is already used by a connected site.
3. **Operating system:** the system of the client computer.
4. **How the site joins the Tailscale network:** choose **Automatically** if it is offered. Otherwise:
   - **With a join key I created:** paste a key made in the Tailscale admin console (*Settings → Keys → Generate auth key*, choose *Pre-approved*).
   - **The site signs in itself:** the script shows a link, and the operator signs in with an account of your Tailscale network.
5. Click **Generate the setup script**.

Send the site operator:

- the **setup script**;
- the **names of all the sites** to create on that computer, for example `hospital-01`, `hospital-02`, `hospital-03`. Each name must be unique in the whole study.

> The setup script contains the study's access key. Send each script only to the computer it was made for. A join key created automatically can be used once, within 24 hours.

---

## Part 2. Set up the client computer (site operator)

Follow the section of your system.

### Windows

**Step 1. Download the files.** Put these files in one folder, for example `Downloads\medfl_setup`:

- the setup script from the coordinator;
- [medfl_sites_windows.ps1](LINK_MEDFL_SITES_WINDOWS);
- [medfl_client_app.py](LINK_MEDFL_CLIENT_APP).

Log in with the Windows account that will stay logged in during the study. The sites start when this account logs in.

**Step 2. Run the setup script.**

1. Click the Start menu, type `PowerShell`, right-click **Windows PowerShell**, then click **Run as administrator**.
2. Type `cd ` (with a space), drag the `medfl_setup` folder into the window, and press **Enter**.
3. Type this line, with the file name of your setup script, and press **Enter**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\medfl_setup_hospital-01.ps1
   ```
4. Wait for **[MEDfl] Done.** If a sign-in link appears, open it and sign in.

A black console window opens for the first site. Leave it open: step 3 replaces it.

**Step 3. Run the sites script.**

1. In the folder, right-click `medfl_sites_windows.ps1`, then click **Run with PowerShell**. Click **Yes** when Windows asks for administrator rights.
2. When the script asks for **Other sites**, type the names of the other sites of this computer, separated by commas, for example `hospital-02, hospital-03`. If the computer holds only one site, just press **Enter**.
3. The data folder of each site opens. Copy the site's `dataset.csv` (and `holdout.csv` if you have one) into it, then press **Enter** in the script.

One window opens per site, and a shortcut **MEDfl \<site\>** appears on the desktop for each site.

**Step 4. Wait for the first start.** Each new site installs MEDfl: 10 to 20 minutes. The site is ready when its window shows everything in green (see [What a ready site looks like](#what-a-ready-site-looks-like)).

### macOS

**Step 1. Download the files.** Put these files in one folder, for example `Downloads/medfl_setup`:

- the setup script from the coordinator;
- [medfl_sites_macos.sh](LINK_MEDFL_SITES_MACOS);
- [medfl_client_app.py](LINK_MEDFL_CLIENT_APP).

Then:

- install **Tailscale** from <https://tailscale.com/download/mac> and open it once;
- if Python 3.10, 3.11 or 3.12 is not installed, install **Python 3.12** from <https://www.python.org/downloads/macos/>.

**Step 2. Run the setup script.**

1. Open **Terminal** (Applications → Utilities → Terminal).
2. Type `bash ` (with a space), drag the setup script into the window, and press **Enter**. Do not use `sudo`.
3. Wait for **[MEDfl] Done.** If a sign-in link appears, open it and sign in.

**Step 3. Run the sites script.**

1. In Terminal, type `bash ` (with a space), drag `medfl_sites_macos.sh` into the window, and press **Enter**.
2. When the script asks for **Other sites**, type the names of the other sites of this Mac, separated by spaces, for example `hospital-02 hospital-03`. If the Mac holds only one site, just press **Enter**.
3. When it asks **Show one window per site**, press **Enter** (yes).
4. The data folder of each site opens in the Finder. Copy the site's `dataset.csv` (and `holdout.csv` if you have one) into it, then press **Enter** in Terminal.

**Step 4. Wait for the first start.** Each new site installs MEDfl: 10 to 20 minutes.

### Linux

**Step 1. Download the files.** Put these files in one folder, for example `Downloads/medfl_setup`:

- the setup script from the coordinator;
- [medfl_sites_linux.sh](LINK_MEDFL_SITES_LINUX);
- [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) (only if the computer has a desktop and you want one window per site).

**Step 2. Run the setup script.**

1. Open the folder in the file manager, right-click in it, and choose **Open in Terminal**.
2. Type this line, with the file name of your setup script, and press **Enter**. Type your password when asked:
   ```bash
   sudo bash medfl_setup_hospital-01.sh
   ```
3. Wait for **[MEDfl] Done.** If a sign-in link appears, open it and sign in.

**Step 3. Run the sites script.**

1. In the same terminal, type:
   ```bash
   sudo bash medfl_sites_linux.sh
   ```
2. When the script asks for **Other sites**, type the names of the other sites of this computer, separated by spaces, for example `hospital-02 hospital-03`. If the computer holds only one site, just press **Enter**.
3. When it asks **Show one window per site**, type `y` on a computer with a desktop, or press **Enter** on a server. Without windows, the sites run in the background and start when the computer starts.
4. The script lists the data folder of each site. Copy the site's `dataset.csv` (and `holdout.csv` if you have one) into it, then press **Enter**.

**Step 4. Wait for the first start.** Each new site installs MEDfl: 10 to 20 minutes.

---

## What a ready site looks like

**In the client app window**, every line is green:

| Line | Ready |
|---|---|
| Tailscale | 🟢 connected |
| Data | 🟢 dataset.csv ✓ · holdout.csv ✓ (🟠 if holdout.csv is missing: it is only needed for the holdout test) |
| Agent | 🟢 running |
| MEDfl | 🟢 ready (🟠 *installing…* for 10 to 20 minutes at the first start) |
| Coordinator connection | 🟢 connected |
| Registration | 🟢 sent as \<site\> |

**Without the app**, run the status script: [medfl_status_windows.ps1](LINK_MEDFL_STATUS_WINDOWS) · [medfl_status_macos.sh](LINK_MEDFL_STATUS_MACOS) · [medfl_status_linux.sh](LINK_MEDFL_STATUS_LINUX). For each site, it shows its data files, whether it is running, and the last lines of its log. A ready site shows `HELLO sent` near the end of its log.

---

## Part 3. Check the sites (coordinator)

1. In MEDomicsLab, in the real-world scene, open the **FL Network** node. Each connected site appears under its name, grouped by computer.
2. Open the network check window and select the sites. In each site's dataset tab, check that the number of rows matches the site's file.
3. Validate the network, then do a short test run, for example 2 rounds. In each client app window, the **Training** tab shows the rounds and ends with *Last training: success*.

---

## Everyday use

| To... | Do this |
|---|---|
| **Start the sites** | They start by themselves when the user logs in (Windows, macOS, Linux with windows) or when the computer starts (Linux without windows). |
| **Open a closed site window** | Windows: double-click its desktop shortcut **MEDfl \<site\>**. Linux: open **MEDfl \<site\>** from the applications menu. macOS: run the sites script again and press Enter at every question. |
| **Stop a site** | Close its window. The app asks first, and also stops a training in progress. |
| **See the state of the sites** | Run the status script of your system. |
| **Replace the data** | Replace `dataset.csv` or `holdout.csv` in the site's `data` folder. The site reads them when the coordinator asks. |
| **Add a site later** | Run the sites script again and type only the new name. |
| **Remove a site** | Run the remove script ([Windows](LINK_MEDFL_REMOVE_WINDOWS) · [macOS](LINK_MEDFL_REMOVE_MACOS) · [Linux](LINK_MEDFL_REMOVE_LINUX)) and type the site's name. Type `ALL` to remove every site of the computer. |

---

## Troubleshooting

| Problem | What to do |
|---|---|
| The setup script stops with **"cannot reach the coordinator"** | MEDomicsLab must be open on the coordinator's computer, with Tailscale connected. Then run the setup script again. |
| **"tailscale up failed: the join key may be used or expired"** | Ask the coordinator for a new setup script. |
| **"open PowerShell as administrator"** (Windows) | Redo step 2: right-click Windows PowerShell, then **Run as administrator**. |
| Right-click → **Run with PowerShell** opens and closes at once (Windows) | Open PowerShell as administrator, type `cd ` and drag the folder in, then run: `powershell -ExecutionPolicy Bypass -File .\medfl_sites_windows.ps1` |
| **"the first site is not installed"** | Run the setup script (step 2) before the sites script. |
| *Coordinator connection: error* | MEDomicsLab is closed on the coordinator, or Tailscale is disconnected on one of the two computers. The site tries again every 10 seconds. |
| *Registration: refused by the coordinator* | The study's access key changed. Ask the coordinator for a new setup script, run it, then run the sites script again. |
| *MEDfl: installation failed* | Check the internet connection and the free disk space, then close and reopen the site's window. It tries again at each start. |
| A site does not appear on the coordinator | Run the status script and read the last lines of that site's log. |
| Only one of two sites appears | Two sites have the same name. Remove one with the remove script and add it again with another name. |
| The app windows do not open (macOS or Linux) | The script falls back to background sites and says why. They still work: use the status script to follow them. |

Still stuck? Send the coordinator the output of the status script.

---

## Appendix: where the files are

Each site has its own folder. The patient data never leaves it: the coordinator receives only statistics about the dataset, model updates and aggregated results.

| | First site | Other sites |
|---|---|---|
| Windows | `C:\medfl\` | `C:\medfl_sites\<site>\` |
| macOS and Linux | `~/medfl/` | `~/medfl_sites/<site>/` |

```
<site folder>
├── data/dataset.csv     training data    ← you put it here
├── data/holdout.csv     holdout data     ← you put it here (optional)
├── logs/agent.log       connection and installation log
├── logs/client.log      training log
├── env/                 the site's own copy of MEDfl (installed at its first start)
├── medfl_agent.py       the program that connects to the coordinator
└── medfl_agent.json     the site name, the coordinator address and the study's access key
```

> Several sites on one computer are separate programs with separate folders, run by the same user. This is fine for tests and demonstrations. It does not give the separation of real hospitals: present it as "simulated sites on a shared computer".
