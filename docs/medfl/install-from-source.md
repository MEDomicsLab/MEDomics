---
description: Run the MEDfl app from its source code, for development and contributions.
---

# Install from the source code

This guide is for **developers** who want to run the MEDfl app from its source code, modify it or contribute. To simply use the app, follow [Install with the installer](installation.md) instead.

## Prerequisites

Install these tools first:

| Tool | Version | Download |
| --- | --- | --- |
| **Git** | any recent version | [git-scm.com](https://git-scm.com/downloads) |
| **Node.js** and **npm** | Node.js 18 (with npm 9) | [nodejs.org](https://nodejs.org/en/download) |
| **Go** | 1.22 or later | [go.dev](https://go.dev/dl/) |

{% tabs %}
{% tab title="Windows" %}
Also install the **Visual Studio Build Tools** with the **Desktop development with C++** workload. Some npm packages compile native code during `npm install`.
{% endtab %}

{% tab title="macOS" %}
Also install the **Xcode Command Line Tools**:

```bash
xcode-select --install
```
{% endtab %}

{% tab title="Linux" %}
Also install the build tools:

```bash
sudo apt install build-essential
```
{% endtab %}
{% endtabs %}

## 1. Clone the project

The MEDfl app is on the `medfl_standalone` branch of the MEDomicsLab repository.

{% tabs %}
{% tab title="SSH (recommended)" %}
```bash
git clone -b medfl_standalone git@github.com:MEDomics-UdeS/MEDomicsLab.git
```
{% endtab %}

{% tab title="HTTPS" %}
```bash
git clone -b medfl_standalone https://github.com/MEDomics-UdeS/MEDomicsLab.git
```
{% endtab %}
{% endtabs %}

Then open the project folder:

```bash
cd MEDomicsLab
```

## 2. Install the npm packages

```bash
npm install
```

## 3. Build the Go server

The app uses a server written in Go. Build it with the script for your system:

{% tabs %}
{% tab title="Windows" %}
```powershell
.\utilScripts\pack_GO.bat
```
{% endtab %}

{% tab title="macOS" %}
```bash
bash utilScripts/pack_GO_mac.sh
```
{% endtab %}

{% tab title="Linux" %}
```bash
bash utilScripts/pack_GO_linux.sh
```
{% endtab %}
{% endtabs %}

{% hint style="info" %}
Run this step again each time you change the code in `go_server/`.
{% endhint %}

## 4. Start the app

```bash
npm run dev
```

The app opens in development mode. The first start can take a minute while the interface compiles.

## 5. Let the first setup install the components

At the first start, the app opens the **first setup** window. Click **Start setup**. The app installs:

* **its own Python environment** (Python 3.9) with the MEDfl package and the other packages listed in `pythonEnv/medfl_requirements.txt`,
* **MongoDB**, the database used by the app.

Wait until the installation finishes. It can take 10 to 30 minutes. You do not need Conda.

{% hint style="warning" %}
Do not use the `pythonEnv/create_conda_env_*` scripts for the MEDfl app. They install the requirements of the full MEDomics platform, which do not include MEDfl.
{% endhint %}

## 6. Choose a workspace and check the setup

These steps are the same as with the installer:

1. [Choose a workspace](installation.md#step-3-choose-a-workspace).
2. [Check that everything is ready](installation.md#step-4-check-that-everything-is-ready) in **Settings**.

## Working on the Python code

The app uses the Python environment installed by the first setup:

| System | Python executable |
| --- | --- |
| Windows | `%USERPROFILE%\.medfl-app\python\python.exe` |
| macOS and Linux | `~/.medfl-app/python/bin/python` |

To add a package while developing, install it into this environment:

{% tabs %}
{% tab title="Windows" %}
```powershell
& "$env:USERPROFILE\.medfl-app\python\python.exe" -m pip install <package_name>
```
{% endtab %}

{% tab title="macOS and Linux" %}
```bash
~/.medfl-app/python/bin/python -m pip install <package_name>
```
{% endtab %}
{% endtabs %}

Then add the package, with its exact version, to `pythonEnv/medfl_requirements.txt`, so that the installer installs it for every user.

## Building an installer

To create an installer for your system, run the command for your system. Build each installer on the system it targets.

| System | Command | Output |
| --- | --- | --- |
| Windows | `npm run build:win` | `build/dist/MEDfl-<version>-win.exe` |
| macOS | `npm run build:mac` | `build/dist/MEDfl-<version>-mac.dmg` and `.pkg` |
| Linux | `npm run build:linux` | `build/dist/MEDfl-<version>-linux.deb` |

## Next

Now that the app is running, discover it in [Interface overview](interface-overview.md).
