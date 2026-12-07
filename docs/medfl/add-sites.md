# Adding sites to a computer that already has sites

This guide adds one or more **new sites** to a client computer that is already set up for the study. You do **not** run the setup script again, and you do not need anything new from the coordinator except the names of the new sites.

> **Before this guide:** the computer must already have its first site, set up with [Connecting client sites](real-world-client-setup.md).

> **Time needed:** about 5 minutes of work. Then each new site installs MEDfl by itself at its first start: 10 to 20 minutes, and about **7 GB of free disk space per new site**.

---

## What you need

- [ ] The **names of the new sites**, given by the coordinator, for example `hospital-04`, `hospital-05`. Each name must be unique in the whole study. Use letters, digits and `-` only.
- [ ] The **data files** of each new site: `dataset.csv` (required) and `holdout.csv` (optional, for the holdout test). Same columns and same target column as the other sites.
- [ ] The **sites script** of your system, and the **client app**, in the same folder. Use the ones from the first setup if you still have them (for example `Downloads\medfl_setup`), or download them again:

  | | Sites script | Client app |
  |---|---|---|
  | Windows | [medfl_sites_windows.ps1](LINK_MEDFL_SITES_WINDOWS) | [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) |
  | macOS | [medfl_sites_macos.sh](LINK_MEDFL_SITES_MACOS) | [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) |
  | Linux | [medfl_sites_linux.sh](LINK_MEDFL_SITES_LINUX) | [medfl_client_app.py](LINK_MEDFL_CLIENT_APP) |

- [ ] The **same account** as during the first setup (the account that ran the setup script).

{% hint style="warning" %}
**Do not add sites during a training.** The sites script restarts **all** the sites of the computer, including the existing ones. A training in progress on this computer would stop.
{% endhint %}

---

## What the script does

When you give it new names, the sites script:

1. lists the sites **already on the computer** and keeps them as they are;
2. creates a folder for each new site, with a copy of the first site's agent and settings (same coordinator, same study key, same MEDfl version);
3. makes the new sites start at login (or at startup on Linux without windows), with a desktop shortcut on Windows;
4. opens the data folders of the sites that have no data yet;
5. restarts all the sites.

A name that already exists on the computer is skipped with the message *"already exists on this machine: kept as it is"*. Nothing is overwritten.

---

## Windows

1. In the folder of the scripts, right-click `medfl_sites_windows.ps1`, then click **Run with PowerShell**. Click **Yes** when Windows asks for administrator rights.
2. The script shows **Sites already on this PC**. Check that your existing sites are listed.
3. At **Other sites**, type **only the new names**, separated by commas, for example `hospital-04, hospital-05`, and press **Enter**.
4. The data folder of each new site opens. Copy the site's `dataset.csv` (and `holdout.csv`) into it, then press **Enter** in the script.

One window opens per site, and a new shortcut **MEDfl \<site\>** appears on the desktop for each new site.

> 🖼️ **[IMAGE]** The sites script on Windows: the line *Sites already on this PC: hospital-01, hospital-02, hospital-03*, the answer `hospital-04, hospital-05` at *Other sites*, and the lines *Site hospital-04 created in C:\medfl_sites\hospital-04*.

## macOS

1. Open **Terminal**, type `bash ` (with a space), drag `medfl_sites_macos.sh` into the window, and press **Enter**. Do not use `sudo`.
2. The script shows **Sites already on this Mac**. Check that your existing sites are listed.
3. At **Other sites**, type **only the new names**, separated by spaces, for example `hospital-04 hospital-05`, and press **Enter**.
4. At **Show one window per site**, give the **same answer as during the first setup** (press **Enter** for yes).
5. The data folder of each new site opens in the Finder. Copy the site's `dataset.csv` (and `holdout.csv`) into it, then press **Enter** in Terminal.

## Linux

1. Open a terminal in the folder of the scripts and type (type your password when asked):
   ```bash
   sudo bash medfl_sites_linux.sh
   ```
2. The script shows **Sites already on this machine**. Check that your existing sites are listed.
3. At **Other sites**, type **only the new names**, separated by spaces, for example `hospital-04 hospital-05`, and press **Enter**.
4. At **Show one window per site**, give the **same answer as during the first setup**: `y` if the sites have windows, **Enter** if they run in the background.
5. The script lists the data folder of each new site. Copy the site's `dataset.csv` (and `holdout.csv`) into it, then press **Enter**.

{% hint style="info" %}
**Why the same answer?** The answer applies to every site of the computer, not only the new ones. Answering differently switches all the existing sites between windows and background mode.
{% endhint %}

---

## Where the new sites are

| | New site folder | Data folder |
|---|---|---|
| Windows | `C:\medfl_sites\<site>\` | `C:\medfl_sites\<site>\data\` |
| macOS and Linux | `~/medfl_sites/<site>/` | `~/medfl_sites/<site>/data/` |

You can also add the data later: put `dataset.csv` and `holdout.csv` in the data folder at any time, with these exact names. The site reads them when the coordinator asks.

---

## Check the new sites

1. **Wait for the first start.** Each new site installs MEDfl: 10 to 20 minutes, shown as 🟠 *installing…* on the MEDfl line. The existing sites reconnect within a minute.
2. **On the client computer**, every line of each new site's window turns green (Tailscale, Data, Agent, MEDfl, Coordinator connection, Registration). Without the app, run the status script ([Windows](LINK_MEDFL_STATUS_WINDOWS) · [macOS](LINK_MEDFL_STATUS_MACOS) · [Linux](LINK_MEDFL_STATUS_LINUX)): each new site shows `HELLO sent` near the end of its log.
3. **In MEDomicsLab (coordinator)**, open the **FL Network** node. The new sites appear under the computer, next to the existing ones. Open the network check window, select the sites of the training, check their number of rows and **validate the network** again.
4. In the **FL Strategy** node, raise **Min Fit Clients**, **Min Evaluate Clients** and **Min Available Clients** to the new number of sites.

> 🖼️ **[IMAGE]** The FL Network node with the new sites `hospital-04` and `hospital-05` listed under the same computer as the existing sites.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| **"the first site is not installed"** | The script did not find the first site. Run it from the **same account** as during the first setup. If the first site was removed, run the setup script from the coordinator first. |
| **"'…' is not a valid site name"** | Use letters, digits and `-` only, without spaces inside a name. Nothing was created: run the script again. |
| *"already exists on this machine: kept as it is"* | This name is already a site of this computer. Nothing to do, or choose another name if you wanted a new site. |
| A new site appears in place of another one on the coordinator, or only one of two sites appears | Two sites of the study have the same name. Remove the new one with the remove script ([Windows](LINK_MEDFL_REMOVE_WINDOWS) · [macOS](LINK_MEDFL_REMOVE_MACOS) · [Linux](LINK_MEDFL_REMOVE_LINUX)) and add it again with another name. |
| *MEDfl: installation failed* | Check the internet connection and the **free disk space** (about 7 GB per site), then close and reopen the site's window. It tries again at each start. |
| A training stopped while adding sites | The script restarts every site of the computer. Run the training again once all the sites are green. |
| The existing sites switched between windows and background | You answered the *Show one window per site* question differently from the first setup. Run the sites script again, press **Enter** at *Other sites*, and give the original answer. |

Still stuck? Send the coordinator the output of the status script.
