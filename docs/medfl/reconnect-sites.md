# Reusing installed sites for a new training

You set up the coordinator and the client sites once. On the following days, you **do not run the setup again**: the sites are still installed and reconnect by themselves. This guide shows how to bring them back online and start a new training.

> **Before this guide:** the sites must have been set up once with [Setting up the coordinator](coordinator-setup.md) and [Connecting client sites](real-world-client-setup.md).

> **Time needed:** about 5 minutes. Nothing is installed again.

---

## What stays in place between two sessions

| Kept | Where |
|---|---|
| The study network (Tailscale) and the address of the coordinator | Tailscale, on every computer |
| The study's access key | On the coordinator, created once and reused |
| Each site: its name, its MEDfl installation, its data | The site folder (`C:\medfl\`, `~/medfl/`, `…\medfl_sites\<site>\`) |
| The automatic start of the sites | At login (Windows, macOS, Linux with windows) or at startup (Linux without windows) |

So reconnecting is only: **open MEDomicsLab, start the client computers, check the sites, validate the network.**

---

## Quick checklist

**Coordinator**

- [ ] Tailscale connected.
- [ ] MEDomicsLab open, and kept open during the whole training.

**Each client computer**

- [ ] Turned on, logged in with the account used during the setup.
- [ ] Tailscale connected.
- [ ] Every site window green, or the status script shows `HELLO sent`.
- [ ] The right `dataset.csv` and `holdout.csv` in each site's `data` folder.

**In MEDomicsLab**

- [ ] All the sites listed in the **FL Network** node.
- [ ] Network validated: the node is green.

---

## Step 1. Start the coordinator

1. Turn on the coordinator computer and check that **Tailscale is connected** (Tailscale icon in the taskbar or menu bar).
2. Open **MEDomicsLab** and your workspace.
3. Optional: in **Scripts → Network setup → Tailscale**, check the green **Connected** badge.

> If you are unsure about the coordinator, run the [coordinator script](coordinator-setup.md) again. It changes nothing that already works and ends with green lines when everything is ready.

> 🖼️ **[IMAGE]** The Network setup window, Tailscale tab, with the green Connected badge and the Tailscale address of the coordinator.

---

## Step 2. Start the client sites

On each client computer:

1. Turn it on and **log in with the same account** as during the setup. The sites start by themselves:

   | System | How the sites start |
   |---|---|
   | Windows | At login: one window opens per site. |
   | macOS | At login: one window opens per site (or the sites run in the background). |
   | Linux with windows | At login: one window opens per site. |
   | Linux without windows | When the computer starts, in the background. Nothing to do. |

2. Check that **Tailscale is connected** on this computer too.

If a site window does not open:

| System | Open it by hand |
|---|---|
| Windows | Double-click the desktop shortcut **MEDfl \<site\>**. |
| Linux | Open **MEDfl \<site\>** from the applications menu. |
| macOS | Run the sites script again and press **Enter** at every question. It keeps the existing sites as they are and starts them. |

> **The computers stayed on since the last session?** You have nothing to do. The sites kept running and try to reach the coordinator every 10 seconds. They reconnect by themselves as soon as MEDomicsLab is open.

> **The order does not matter.** You can start the sites before the coordinator: they wait for it.

---

## Step 3. Check that each site is connected

**In the client app window**, every line must be green: Tailscale, Data, Agent, MEDfl, Coordinator connection, Registration.

> 🖼️ **[IMAGE]** A client app window after a restart, with every status line green and *Registration: sent as \<site\>*.

**Without the app**, run the status script of your system ([Windows](LINK_MEDFL_STATUS_WINDOWS) · [macOS](LINK_MEDFL_STATUS_MACOS) · [Linux](LINK_MEDFL_STATUS_LINUX)). A connected site shows `HELLO sent` near the end of its log.

---

## Step 4. Update the data (only if it changed)

The sites keep their data from the last session. To train on new data:

1. Open the site's `data` folder (see [where the files are](real-world-client-setup.md#appendix-where-the-files-are)).
2. Replace `dataset.csv` and, for the holdout test, `holdout.csv`. **Keep these exact names.**

You do not need to restart the site: it reads the files when the coordinator asks for them. All the sites of a study must keep the same columns and the same target column.

---

## Step 5. Validate the network in MEDomicsLab

The validation of the last session is not reused: the sites went offline in between, so you must validate the network again.

1. Open your real-world scene (or create a new one).
2. Open the **FL Network** node. Each connected site appears under its name, grouped by computer.
3. Open the network check window, **select the sites** of this training, and check their number of rows.
4. **Validate the network.** The node turns green.

> 🖼️ **[IMAGE]** The FL Network node after a restart, with the sites of the previous session connected again.

> If you changed the data in step 4, check the columns again in the **ML Strategy** node: only the columns present on every selected site are offered.

---

## Step 6. Run the new training

Check the settings of the scene (model, strategy, number of rounds, post-training options), **change the model name** in the post-training options if you do not want to overwrite the previous model, then click **Run**.

You can also use **only some of the sites**: select only them in step 5 and set **Min Fit Clients**, **Min Evaluate Clients** and **Min Available Clients** to their number.

---

## When a new MEDfl version is published

The sites keep the MEDfl version they installed. To move a computer to a new version:

1. **Update MEDomicsLab** on the coordinator first.
2. **Update the first site** of the computer: run its setup script again, as during the setup. It does not join Tailscale again (it is already connected), it downloads the new agent from the coordinator and restarts the site.
3. **Update the other sites** of the same computer: copy `medfl_agent.py` from the first site's folder into each other site's folder, replacing the old file, then close and reopen each site window (Linux without windows: `sudo systemctl restart medfl-agent-<site>`).

   | | Copy from | To |
   |---|---|---|
   | Windows | `C:\medfl\medfl_agent.py` | `C:\medfl_sites\<site>\medfl_agent.py` |
   | macOS and Linux | `~/medfl/medfl_agent.py` | `~/medfl_sites/<site>/medfl_agent.py` |

At its next start, each site installs the new version by itself: a few minutes, shown as 🟠 *installing…* on the MEDfl line.

> All the sites of a training must run the **same MEDfl version** as the coordinator. Update every computer before running.

> The setup script can only be run again if MEDomicsLab is open on the coordinator. If it stops with *"the join key may be used or expired"*, the computer has left the Tailscale network: ask the coordinator for a new setup script.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| A site does not appear in the FL Network node | Check its window or the status script on that computer. MEDomicsLab must be open, and Tailscale connected on both computers. |
| *Coordinator connection: error* | MEDomicsLab is closed on the coordinator, or Tailscale is disconnected on one of the two computers. The site tries again every 10 seconds. |
| *Registration: refused by the coordinator* | The study's access key changed, usually because MEDomicsLab now runs on **another computer or user account**. Generate a new setup script for each client computer, run it, then run the sites script again. |
| Tailscale is disconnected on a client computer | Open the Tailscale app and connect. If it asks to sign in again, the device key expired: in the Tailscale admin console, open **Machines** and **Disable key expiry** for this computer, or ask the coordinator for a new setup script. |
| The coordinator's Tailscale address changed | The coordinator was removed from the Tailscale network and added again. Every site still uses the old address: generate and run new setup scripts on every client computer. |
| A site window shows *MEDfl: installing…* again | The site found a broken or outdated installation and repairs it. Wait until it turns green. |
| The FL Network node stays orange | Open the network check window, select the sites again and validate. |
| The run waits forever at the first round | Fewer sites are connected than **Min Available Clients**. Lower it or reconnect the missing sites. |

Still stuck? Send the coordinator the output of the status script.
