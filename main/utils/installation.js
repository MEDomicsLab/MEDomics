import { app } from "electron"
import { execCallbacksForChildWithNotifications } from "../utils/pythonEnv"
import { mainWindow, getMongoDBPath } from "../background"
import { getBundledPythonEnvironment } from "../utils/pythonEnv"
import fs from "fs"
import { getAppHomeDir } from "./medflStandalone"

//**** LOG ****// This is used to send the console.log messages to the main window
const originalConsoleLog = console.log
/**
 * @description Sends the console.log messages to the main window
 * @param {*} message The message to send
 * @summary We redefine the console.log function to send the messages to the main window
 */
console.log = function () {
  try {
    originalConsoleLog(...arguments)
    if (mainWindow !== undefined) {
      mainWindow.webContents.send("log", ...arguments)
    }
  } catch (error) {
    console.error(error)
  }
}


export const checkIsBrewInstalled = async () => {
  let isBrewInstalled = false
  try {
    let { stdout, stderr } = await exec(`brew --version`)
    isBrewInstalled = stdout !== "" && stderr === ""
  } catch (error) {
    isBrewInstalled = false
  }
  return isBrewInstalled
}

export const checkIsXcodeSelectInstalled = async () => {
  let isXcodeSelectInstalled = false
  try {
    let { stdout, stderr } = await exec(`xcode-select -p`)
    isXcodeSelectInstalled = stdout !== "" && stderr === ""
  } catch (error) {
    isXcodeSelectInstalled = false
  }
}

export const installBrew = async () => {
  let installBrewPromise = exec(`/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`)
  execCallbacksForChildWithNotifications(installBrewPromise.child, "Installing Homebrew", mainWindow)
  await installBrewPromise
  return true
}

export const installXcodeSelect = async () => {
  let installXcodeSelectPromise = exec(`xcode-select --install`)
  execCallbacksForChildWithNotifications(installXcodeSelectPromise.child, "Installing Xcode Command Line Tools", mainWindow)
  await installXcodeSelectPromise
  return true
}


var path = require("path")
const util = require("util")
const exec = util.promisify(require("child_process").exec)

export const checkRequirements = async () => {
  // Create the app's home folder (~/.medfl-app in MEDfl standalone, ~/.medomics otherwise) if needed
  if (!fs.existsSync(getAppHomeDir())) {
    fs.mkdirSync(getAppHomeDir())
  }
  let mongoDBInstalled = getMongoDBPath()
  let pythonInstalled = getBundledPythonEnvironment()

  console.log("MongoDB installed: " + mongoDBInstalled)
  console.log("Python installed: " + pythonInstalled)
  return { pythonInstalled: pythonInstalled, mongoDBInstalled: mongoDBInstalled }
}

export const installMongoDB = async () => {
  if (process.platform === "win32") {
    // Download MongoDB installer
    const downloadUrl = "https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-7.0.12-signed.msi"
    const downloadPath = path.join(app.getPath("downloads"), "mongodb-windows-x86_64-7.0.12-signed.msi")
    let downloadMongoDBPromise = exec(`curl -o ${downloadPath} ${downloadUrl}`)
    execCallbacksForChildWithNotifications(downloadMongoDBPromise.child, "Downloading MongoDB installer", mainWindow)
    await downloadMongoDBPromise
    // Install MongoDB
    // msiexec.exe /l*v mdbinstall.log /qb /i mongodb-windows-x86_64-7.0.12-signed.msi ADDLOCAL="ServerNoService" SHOULD_INSTALL_COMPASS="0"
    let installMongoDBPromise = exec(`msiexec.exe /l*v mdbinstall.log /qb /i ${downloadPath} ADDLOCAL="ServerNoService" SHOULD_INSTALL_COMPASS="0"`)
    execCallbacksForChildWithNotifications(installMongoDBPromise.child, "Installing MongoDB", mainWindow)
    await installMongoDBPromise

    let removeMongoDBInstallerPromise = exec(`rm ${downloadPath}`, { shell: "powershell" })
    execCallbacksForChildWithNotifications(removeMongoDBInstallerPromise.child, "Removing MongoDB installer", mainWindow)
    await removeMongoDBInstallerPromise

    return getMongoDBPath() !== null
  } else if (process.platform === "darwin") {
    if (getMongoDBPath() !== null) {
      return true
    }
    // Install MongoDB in the app's home folder (~/.medfl-app/mongodb), the only place getMongoDBPath() looks in production.
    // Same archive as the .pkg preinstall (build/pkg-scripts/preinstall.sh); no Homebrew needed.
    const architecture = process.arch === "arm64" ? "arm64" : "x86_64"
    const archiveName = `mongodb-macos-${architecture}-7.0.15.tgz`
    const downloadUrl = `https://fastdl.mongodb.org/osx/${archiveName}`
    const appHomeDir = getAppHomeDir()
    const downloadPath = path.join(appHomeDir, archiveName)

    let downloadMongoDBPromise = exec(`curl -fsSL -o "${downloadPath}" "${downloadUrl}"`)
    execCallbacksForChildWithNotifications(downloadMongoDBPromise.child, "Downloading MongoDB", mainWindow)
    await downloadMongoDBPromise

    // The archive holds one folder (mongodb-macos-<arch>-7.0.15), renamed to "mongodb"
    let command = `rm -rf "${appHomeDir}/mongodb" "${appHomeDir}"/mongodb-macos-* && tar -xzf "${downloadPath}" -C "${appHomeDir}" && mv "${appHomeDir}"/mongodb-macos-* "${appHomeDir}/mongodb" && rm -f "${downloadPath}"`
    let installMongoDBPromise = exec(command)
    execCallbacksForChildWithNotifications(installMongoDBPromise.child, "Installing MongoDB", mainWindow)
    await installMongoDBPromise

    return getMongoDBPath() !== null
  } else if (process.platform === "linux") {
    const linuxURLDict = {
      "Ubuntu 24.04 x86_64": "https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-ubuntu2404-8.0.9.tgz",
      "Ubuntu 20.04 x86_64": "https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-ubuntu2004-7.0.15.tgz",
      "Ubuntu 22.04 x86_64": "https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-ubuntu2204-7.0.15.tgz",
      "Ubuntu 20.04 aarch64": "https://fastdl.mongodb.org/linux/mongodb-linux-aarch64-ubuntu2004-7.0.15.tgz",
      "Ubuntu 22.04 aarch64": "https://fastdl.mongodb.org/linux/mongodb-linux-aarch64-ubuntu2204-7.0.15.tgz",
      "Debian 10 x86_64": "https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-debian10-7.0.15.tgz",
      "Debian 11 x86_64": "https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-debian11-7.0.15.tgz",
    }
    // Check if MongoDB is installed
    if (getMongoDBPath() !== null) {
      return true
    }
    // Check which Linux distribution is being used
    let { stdout, stderr } = await exec(`cat /etc/os-release`)
    let osRelease = stdout
    let isUbuntu = osRelease.includes("Ubuntu")
    if (!isUbuntu) {
      return false
    } else {
      // osRelease is a string with the contents of /etc/os-release
      // Get the version of Ubuntu
      let ubuntuVersion = osRelease.match(/VERSION_ID="(.*)"/)[1]
      // Get the architecture of the system
      let architecture = "x86_64"
      if (process.arch === "arm64") {
        architecture = "aarch64"
      }
      // Get the download URL
      let downloadUrl = linuxURLDict[`Ubuntu ${ubuntuVersion} ${architecture}`]
      // Download MongoDB installer
      let mongoDBVersion = "7.0.15"
      if (ubuntuVersion === "24.04") {
        mongoDBVersion = "8.0.9"
      }
      const downloadPath = path.join(app.getPath("downloads"), `mongodb-linux-${architecture}-ubuntu${ubuntuVersion}-${mongoDBVersion}.tgz`)
      let downloadMongoDBPromise = exec(`curl -o ${downloadPath} ${downloadUrl}`)
      execCallbacksForChildWithNotifications(downloadMongoDBPromise.child, "Downloading MongoDB installer", mainWindow)
      await downloadMongoDBPromise
      // Install MongoDB in the app's home folder (~/.medfl-app in MEDfl standalone, ~/.medomics otherwise)
      ubuntuVersion = ubuntuVersion.replace(".", "")
      const appHomeDir = getAppHomeDir()
      let command = `tar -xvzf ${downloadPath} -C ${appHomeDir}/ && mv ${appHomeDir}/mongodb-linux-${architecture}-ubuntu${ubuntuVersion}-${mongoDBVersion} ${appHomeDir}/mongodb`
      let installMongoDBPromise = exec(command)

      // let installMongoDBPromise = exec(`tar -xvzf ${downloadPath} && mv mongodb-linux-${architecture}-ubuntu${ubuntuVersion}-7.0.15 ${process.env.HOME}/.medomics/mongodb`)
      execCallbacksForChildWithNotifications(installMongoDBPromise.child, "Installing MongoDB", mainWindow)
      await installMongoDBPromise

      const test = getMongoDBPath()

      return getMongoDBPath() !== null
    }
  }
}
