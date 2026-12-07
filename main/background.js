import { app, ipcMain, Menu, dialog, BrowserWindow, protocol, shell, nativeTheme, safeStorage } from "electron"
import axios from "axios"
import os from "os"
import serve from "electron-serve"
import { createWindow, TerminalManager } from "./helpers"
import { installExtension, REACT_DEVELOPER_TOOLS } from "electron-extension-installer"
import MEDconfig from "../medomics.dev"
import { runServer, findAvailablePort } from "./utils/server"
import { setWorkingDirectory, getRecentWorkspacesOptions, loadWorkspaces, createMedomicsDirectory, updateWorkspace, createWorkingDirectory } from "./utils/workspace"
import {
  getBundledPythonEnvironment,
  getInstalledPythonPackagesAsync,
  installPythonPackage,
  installBundledPythonExecutable,
  checkPythonRequirements,
  installRequiredPythonPackages
} from "./utils/pythonEnv"
import { installMongoDB, checkRequirements } from "./utils/installation"
import { APP_DISPLAY_NAME, MEDFL_DOCS_URL, AUTO_UPDATE_ENABLED, getAppHomeDir, getLegacyHomeDir } from "./utils/medflStandalone"

const fs = require("fs")
const terminalManager = new TerminalManager()
var path = require("path")
let mongoProcess = null
const dirTree = require("directory-tree")
const { exec, spawn, execSync } = require("child_process")
let serverProcess = null
const serverState = { serverIsRunning: false }
var serverPort = MEDconfig.defaultPort
var hasBeenSet = false
const isProd = process.env.NODE_ENV === "production"
let splashScreen // The splash screen is the window that is displayed while the application is loading
export var mainWindow // The main window is the window of the application

//**** AUTO UPDATER ****//
const { autoUpdater } = require("electron-updater")
const log = require("electron-log")

autoUpdater.logger = log
autoUpdater.logger.transports.file.level = "info"
autoUpdater.autoDownload = false
autoUpdater.autoInstallOnAppQuit = true

//*********** LOG **************// This is used to send the console.log messages to the main window
//**** ELECTRON-LOG ****//
// Electron log path
// By default, it writes logs to the following locations:
// on Linux: ~/.config/{app name}/logs/main.log
// on macOS: ~/Library/Logs/{app name}/main.log
// on Windows: %USERPROFILE%\AppData\Roaming\{app name}\logs\main.log
const APP_NAME = isProd ? "medomics-platform" : "medomics-platform (development)"

const originalConsoleLog = console.log
/**
 * @description Sends the console.log messages to the main window
 * @param {*} message The message to send
 * @summary We redefine the console.log function to send the messages to the main window
 */
console.log = function () {
  try {
    originalConsoleLog(...arguments)
    log.log(...arguments)
    if (mainWindow !== undefined) {
      // Safely serialize all arguments to a string
      const msg = Array.from(arguments)
        .map((arg) => {
          if (typeof arg === "string") return arg
          try {
            return JSON.stringify(arg)
          } catch {
            return util.inspect(arg, { depth: 2 })
          }
        })
        .join(" ")
      mainWindow.webContents.send("log", msg)
    }
  } catch (error) {
    console.error(error)
  }
}

//**** AUTO-UPDATER ****//

function sendStatusToWindow(text) {
  if (mainWindow && mainWindow.webContents) {
    mainWindow.showMessage(text)
  }
}

autoUpdater.on("checking-for-update", () => {
  sendStatusToWindow("Checking for update...")
})

autoUpdater.on("update-available", (info) => {
  log.info("Update available:", info)

  // Show a dialog to ask the user if they want to download the update
  const dialogOpts = {
    type: "info",
    buttons: ["Download", "Later"],
    title: "Application Update",
    message: "A new version is available",
    detail: `${APP_DISPLAY_NAME} ${info.version} is available. You have ${app.getVersion()}. Would you like to download it now?`
  }

  dialog.showMessageBox(mainWindow, dialogOpts).then((returnValue) => {
    if (returnValue.response === 0) {
      // If the user clicked "Download"
      sendStatusToWindow("Downloading update...")
      autoUpdater.downloadUpdate()
    }
  })
})

autoUpdater.on("update-not-available", (info) => {
  info = JSON.stringify(info)
  sendStatusToWindow(`Update not available. ${info}`)
  sendStatusToWindow(`Current version: ${app.getVersion()}`)
})

autoUpdater.on("error", (err) => {
  sendStatusToWindow("Error in auto-updater. " + err)
})

autoUpdater.on("download-progress", (progressObj) => {
  let log_message = `Download speed: ${progressObj.bytesPerSecond} - `
  log_message += `Downloaded ${progressObj.percent.toFixed(2)}% `
  log_message += `(${progressObj.transferred}/${progressObj.total})`
  log.info(log_message)
  sendStatusToWindow(log_message)
  mainWindow.webContents.send("update-download-progress", progressObj)
})

autoUpdater.on("update-downloaded", (info) => {
  log.info("Update downloaded:", info)
  let downloadPath, debFilePath
  let dialogOpts = {
    type: "info",
    buttons: ["Restart", "Later"],
    title: "Application Update",
    message: "Update Downloaded",
    detail: `${APP_DISPLAY_NAME} ${info.version} has been downloaded. Restart the application to apply the updates.`
  }

  // For Linux, provide additional instructions
  if (process.platform === "linux") {
    downloadPath = path.join(process.env.HOME, ".cache", "medomics-platform-updater", "pending")
    debFilePath = info.files[0].url.split("/").pop()
    dialogOpts = {
      type: "info",
      buttons: ["Copy Command & Quit", "Copy Command", "Later"],
      title: "Application Update",
      message: "Update Downloaded",
      detail: `${APP_DISPLAY_NAME} ${info.version} has been downloaded. On Linux, you may need to run the installer with sudo:\n\nsudo dpkg -i ${path.join(downloadPath, debFilePath)} \n\nClick 'Copy Command & Restart' to copy this command to your clipboard and restart the application, or 'Copy Command' to just copy it.`
    }
  }

  dialog.showMessageBox(mainWindow, dialogOpts).then((returnValue) => {
    if (process.platform === "linux") {
      if (returnValue.response === 0 || returnValue.response === 1) {
        // Construct the command to install the deb file
        const command = `sudo dpkg -i "${path.join(downloadPath, debFilePath)}"`

        // Copy to clipboard
        require("electron").clipboard.writeText(command)

        if (returnValue.response === 0) {
          autoUpdater.quitAndInstall()
        }
      }
    } else if (returnValue.response === 0) {
      autoUpdater.quitAndInstall()
    }
  })
})

if (isProd) {
  serve({ directory: "app" })
} else {
  app.setPath("userData", `${app.getPath("userData")} (development)`)
}

;(async () => {
  await app.whenReady()

  protocol.registerFileProtocol("local", (request, callback) => {
    const url = request.url.replace(/^local:\/\//, "")
    const decodedUrl = decodeURI(url)
    try {
      return callback(decodedUrl)
    } catch (error) {
      console.error("ERROR: registerLocalProtocol: Could not get file path:", error)
    }
  })

  ipcMain.on("get-file-path", (event, configPath) => {
    event.reply("get-file-path-reply", path.resolve(configPath))
  })

  splashScreen = new BrowserWindow({
    icon: path.join(__dirname, "../resources/MEDomicsLabWithShadowNoText100.png"),
    width: 700,
    height: 700,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    center: true,
    show: true
  })

  mainWindow = createWindow("main", {
    width: 1500,
    height: 1000,
    show: false
  })

  if (isProd) {
    splashScreen.loadFile(path.join(__dirname, "splash.html"))
  } else {
    splashScreen.loadFile(path.join(__dirname, "../main/splash.html"))
  }
  splashScreen.once("ready-to-show", () => {
    splashScreen.show()
    splashScreen.focus()
    splashScreen.setAlwaysOnTop(true)
  })
  const openRecentWorkspacesSubmenuOptions = getRecentWorkspacesOptions(null, mainWindow, hasBeenSet, serverPort)
  console.log("openRecentWorkspacesSubmenuOptions", JSON.stringify(openRecentWorkspacesSubmenuOptions, null, 2))
  const menuTemplate = [
    {
      label: "File",
      submenu: [{ label: "Open recent", submenu: getRecentWorkspacesOptions(null, mainWindow, hasBeenSet, serverPort) }, { type: "separator" }, { role: "quit" }]
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { type: "separator" },
        {
          role: "preferences",
          label: "Preferences",
          click: () => {
            console.log("👋")
          },
          submenu: [
            {
              label: "Toggle dark mode",
              click: () => app.emit("toggleDarkMode")
            }
          ]
        }
      ]
    },
    {
      label: "Help",
      submenu: [
        {
          label: "Report an issue",
          click() {
            openWindowFromURL("https://forms.office.com/r/8tbTBHL4bv")
          }
        },
        {
          label: "Contact us",
          click() {
            openWindowFromURL("https://forms.office.com/r/Zr8xJbQs64")
          }
        },
        {
          label: "Join Us on Discord !",
          click() {
            openWindowFromURL("https://discord.gg/ZbaGj8E6mP")
          }
        },
        {
          label: "Documentation",
          click() {
            openWindowFromURL(MEDFL_DOCS_URL)
          }
        },
        { type: "separator" },
        { role: "reload" },
        { role: "forcereload" },
        { role: "toggledevtools" },
        { type: "separator" },
        { role: "resetzoom" },
        { role: "zoomin" },
        { role: "zoomout" },
        { type: "separator" }
      ]
    }
  ]

  console.log("running mode:", isProd ? "production" : "development")
  console.log("process.resourcesPath: ", process.resourcesPath)
  console.log(MEDconfig.runServerAutomatically ? "Server will start automatically here (in background of the application)" : "Server must be started manually")
  let bundledPythonPath = getBundledPythonEnvironment()
  if (MEDconfig.runServerAutomatically) {
    // Start the Go server – Python path is optional (passed if available)
    runServer(isProd, serverPort, serverProcess, serverState, bundledPythonPath)
      .then((process) => {
        serverProcess = process
        console.log("Server process started: ", serverProcess)
      })
      .catch((err) => {
        console.error("Failed to start server: ", err)
      })
  } else {
    //**** NO SERVER ****//
    findAvailablePort(MEDconfig.defaultPort)
      .then((port) => {
        serverPort = port
      })
      .catch((err) => {
        console.error(err)
      })
  }
  const menu = Menu.buildFromTemplate(menuTemplate)
  Menu.setApplicationMenu(menu)

  ipcMain.on("getRecentWorkspaces", (event, data) => {
    // Receives a message from Next.js
    console.log("GetRecentWorkspaces : ", data)
    if (data === "requestRecentWorkspaces") {
      // If the message is "requestRecentWorkspaces", the function getRecentWorkspaces is called
      getRecentWorkspacesOptions(event, mainWindow, hasBeenSet, serverPort)
    }
  })

  ipcMain.handle("updateWorkspace", async (event, data) => {
    // Receives a message from Next.js to update workspace
    console.error("updateWorkspace : ", data)
    console.error("updateWorkspace event : ", event)
    updateWorkspace(data)
  })

  ipcMain.handle("setWorkingDirectory", async (event, data) => {
    app.setPath("sessionData", data)
    createWorkingDirectory() // Create DATA & EXPERIMENTS directories
    console.log(`setWorkingDirectory : ${data}`)
    createMedomicsDirectory(data)
    hasBeenSet = true
    try {
      // Stop MongoDB if it's running
      await stopMongoDB(mongoProcess)
      if (process.platform === "win32") {
        // Kill the process on the port
        // killProcessOnPort(serverPort)
      } else if (process.platform === "darwin") {
        await new Promise((resolve) => {
          exec("pkill -f mongod", (error, stdout, stderr) => {
            resolve()
          })
        })
      } else {
        try {
          execSync("killall mongod")
        } catch (error) {
          console.warn("Failed to kill mongod: ", error)
        }
      }
      // Start MongoDB with the new configuration
      startMongoDB(data, mongoProcess)
      return {
        workingDirectory: dirTree(app.getPath("sessionData")),
        hasBeenSet: hasBeenSet,
        newPort: serverPort
      }
    } catch (error) {
      console.error("Failed to change workspace: ", error)
    }
  })

  /**
   * @description Returns the path of the specified directory of the app
   * @param {String} path The path to get
   * @returns {Promise<String>} The path of the specified directory of the app
   */
  ipcMain.handle("appGetPath", async (_event, path) => {
    return app.getPath(path)
  })

  /**
   * @description Returns the version of the app
   * @returns {Promise<String>} The version of the app
   */
  ipcMain.handle("getAppVersion", async () => {
    return app.getVersion()
  })

  /**
   * @description Copies the source file to the destination file set by the user in the dialog
   * @param {String} source The source file to copy
   * @param {String} defaultPath The default path to set in the dialog - If null, the default path will be the user's home directory
   * @returns {Promise<String>} The destination file
   */
  ipcMain.handle("appCopyFile", async (_event, source) => {
    // Get the filename from the source path
    let filename = path.basename(source)
    let extension = path.extname(source).slice(1)
    console.log("extension", extension)
    const { filePath } = await dialog.showSaveDialog({
      title: "Save file",
      defaultPath: filename.length > 0 ? filename : source,
      filters: [{ name: extension, extensions: [extension] }]
    })
    if (filePath) {
      fs.copyFileSync(source, filePath)
      return filePath
    }
  })

  /**
   * @description select path to folder
   * @returns {String} path to the selected folder
   */
  ipcMain.handle("select-folder-path", async (event) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ["openDirectory"]
    })
    return result
  })

  /**
   * @description Returns the settings
   * @returns {Object} The settings
   * @summary Returns the settings from the settings file if it exists, otherwise returns an empty object
   */
  ipcMain.handle("get-settings", async () => {
    const userDataPath = app.getPath("userData")
    const settingsFilePath = path.join(userDataPath, "settings.json")
    if (fs.existsSync(settingsFilePath)) {
      const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"))
      return settings
    } else {
      return {}
    }
  })

  /**
   * @description Saves the settings
   * @param {*} event The event
   * @param {*} settings The settings to save
   */
  ipcMain.on("save-settings", async (_event, settings) => {
    const userDataPath = app.getPath("userData")
    const settingsFilePath = path.join(userDataPath, "settings.json")
    console.log("settings to save : ", settingsFilePath, settings)
    fs.writeFileSync(settingsFilePath, JSON.stringify(settings))
  })

  /**
   * @description Returns the server status
   * @returns {Boolean} True if the server is running, false otherwise
   */
  ipcMain.handle("server-is-running", async () => {
    return serverState.serverIsRunning
  })

  /**
   * @description Kills the server
   * @returns {Boolean} True if the server was killed successfully, false otherwise
   * @summary Kills the server if it is running
   */
  ipcMain.handle("kill-server", async () => {
    if (serverProcess) {
      let success = await serverProcess.kill()
      serverState.serverIsRunning = false
      return success
    } else {
      return null
    }
  })

  /**
   * @description Starts the server
   * @param {*} event The event
   * @param {*} pythonPath The path to the python executable (optional) - If null, the default python executable will be used (see environment variables MED_ENV)
   * @returns {Boolean} True if the server is running, false otherwise
   */
  ipcMain.handle("start-server", async (_event, pythonPath = null) => {
    if (serverProcess) {
      // kill the server if it is already running
      serverProcess.kill()
    }
    console.log("Received Python path: ", pythonPath)
    if (MEDconfig.runServerAutomatically) {
      runServer(isProd, serverPort, serverProcess, serverState, pythonPath)
        .then((process) => {
          serverProcess = process
          console.log(`success: ${serverState.serverIsRunning}`)
          return serverState.serverIsRunning
        })
        .catch((err) => {
          console.error("Failed to start server: ", err)
          serverState.serverIsRunning = false
          return false
        })
    }
    return serverState.serverIsRunning
  })

  /**
   * @description Opens the dialog to select the python executable path and returns the path to Next.js
   * @param {*} event
   * @param {*} data
   * @returns {String} The path to the python executable
   */
  ipcMain.handle("open-dialog-exe", async (event, data) => {
    if (process.platform !== "win32") {
      const { filePaths } = await dialog.showOpenDialog({
        title: "Select the path to the python executable",
        properties: ["openFile"],
        filters: [{ name: "Python Executable", extensions: ["*"] }]
      })
      return filePaths[0]
    } else {
      const { filePaths } = await dialog.showOpenDialog({
        title: "Select the path to the python executable",
        properties: ["openFile"],
        filters: [{ name: "Executable", extensions: ["exe"] }]
      })
      return filePaths[0]
    }
  })

  ipcMain.on("messageFromNext", (event, data, args) => {
    // Receives a message from Next.js
    console.log("messageFromNext : ", data)
    if (data === "requestDialogFolder") {
      // If the message is "requestDialogFolder", the function setWorkingDirectory is called
      setWorkingDirectory(event, mainWindow)
    } else if (data === "getRecentWorkspaces") {
      let recentWorkspaces = loadWorkspaces()
      event.reply("recentWorkspaces", recentWorkspaces)
    } else if (data === "updateWorkingDirectory") {
      event.reply("updateDirectory", {
        workingDirectory: dirTree(app.getPath("sessionData")),
        hasBeenSet: hasBeenSet,
        newPort: serverPort
      }) // Sends the folder structure to Next.js
    } else if (data === "getServerPort") {
      event.reply("getServerPort", {
        newPort: serverPort
      }) // Sends the folder structure to Next.js
    } else if (data === "requestAppExit") {
      app.exit()
    }
  })


  // --- OAuth Key handlers ---
ipcMain.handle("tailscale-save-oauth-key", async (_event, oauthKey) => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    let settings = {};
    if (fs.existsSync(settingsFilePath)) {
      settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    }
    settings.tailscale = settings.tailscale || {};
    // optional: base64 encode to avoid raw-plaintext-looking, not real security
    settings.tailscale.oauthKey = Buffer.from(oauthKey, "utf8").toString("base64");
    settings.tailscale.oauthSavedAt = new Date().toISOString();
    fs.writeFileSync(settingsFilePath, JSON.stringify(settings, null, 2));
    return { success: true };
  } catch (e) {
    console.error("Failed to save OAuth key:", e);
    return { success: false, message: e.message };
  }
});

ipcMain.handle("tailscale-get-oauth-key", async () => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    if (!fs.existsSync(settingsFilePath)) return { success: false, message: "no settings file" };
    const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    if (!settings.tailscale || !settings.tailscale.oauthKey) {
      return { success: false, message: "oauth key not saved" };
    }
    const oauthKey = Buffer.from(settings.tailscale.oauthKey, "base64").toString("utf8");
    return { success: true, oauthKey };
  } catch (e) {
    console.error("Failed to get OAuth key:", e);
    return { success: false, message: e.message };
  }
});

ipcMain.handle("tailscale-delete-oauth-key", async () => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    if (!fs.existsSync(settingsFilePath)) return { success: true };
    const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    if (settings.tailscale && settings.tailscale.oauthKey) {
      delete settings.tailscale.oauthKey;
      delete settings.tailscale.oauthSavedAt;
      fs.writeFileSync(settingsFilePath, JSON.stringify(settings, null, 2));
    }
    return { success: true };
  } catch (e) {
    console.error("Failed to delete OAuth key:", e);
    return { success: false, message: e.message };
  }
});

ipcMain.handle("tailscale-has-oauth-key", async () => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    if (!fs.existsSync(settingsFilePath)) return { success: true, hasKey: false };
    const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    return { success: true, hasKey: !!(settings.tailscale && settings.tailscale.oauthKey) };
  } catch (e) {
    console.error("Failed to check OAuth key presence:", e);
    return { success: false, message: e.message };
  }
});

// --- Auth Key handlers ---
ipcMain.handle("tailscale-save-auth-key", async (_event, args) => {
  try {
    if (!args || typeof args !== "object") {
      return { success: false, message: "Expected an object with authKey and expires" };
    }
    const { authKey, expires } = args;
    console.log("Saving Auth key:", authKey, "Expires:", expires);

    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    let settings = {};
    if (fs.existsSync(settingsFilePath)) {
      settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    }
    settings.tailscale = settings.tailscale || {};
    settings.tailscale.authKey = Buffer.from(authKey, "utf8").toString("base64");
    settings.tailscale.authSavedAt = new Date().toISOString();
        const expDate = new Date(expires);
    if (isNaN(expDate)) {
      return { success: false, message: "Invalid expiry format" };
    }
    settings.tailscale.expires = expDate.toISOString();
    fs.writeFileSync(settingsFilePath, JSON.stringify(settings, null, 2));
    return { success: true };
  } catch (e) {
    console.error("Failed to save Auth key:", e);
    return { success: false, message: e.message };
  }
});

ipcMain.handle("tailscale-get-auth-key", async () => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    if (!fs.existsSync(settingsFilePath)) {
      return { success: false, message: "no settings file" };
    }

    const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    if (!settings.tailscale || !settings.tailscale.authKey) {
      return { success: false, message: "auth key not saved" };
    }

    const authKey = Buffer.from(settings.tailscale.authKey, "base64").toString("utf8");

    let expires = null;
    let expired = false;
    let remainingSeconds = null;

    if (settings.tailscale.expires) {
      const expDate = new Date(settings.tailscale.expires);
      if (!isNaN(expDate)) {
        const now = Date.now();
        remainingSeconds = Math.max(0, Math.floor((expDate.getTime() - now) / 1000));
        expired = remainingSeconds === 0;
        expires = expDate.toISOString();
      } else {
        console.warn("Invalid expires value in settings:", settings.tailscale.expires);
      }
    }

    return {
      success: true,
      authKey,
      expires, // ISO string or null if absent/invalid
      expired,
      remainingSeconds, // null if unknown
      savedAt: settings.tailscale?.authSavedAt || null,
    };
  } catch (e) {
    console.error("Failed to get Auth key:", e);
    return { success: false, message: e.message };
  }
});


ipcMain.handle("tailscale-delete-auth-key", async () => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    if (!fs.existsSync(settingsFilePath)) return { success: true };
    const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    if (settings.tailscale && settings.tailscale.authKey) {
      delete settings.tailscale.authKey;
      delete settings.tailscale.authSavedAt;
      fs.writeFileSync(settingsFilePath, JSON.stringify(settings, null, 2));
    }
    return { success: true };
  } catch (e) {
    console.error("Failed to delete Auth key:", e);
    return { success: false, message: e.message };
  }
});

ipcMain.handle("tailscale-has-auth-key", async () => {
  try {
    const userDataPath = app.getPath("userData");
    const settingsFilePath = path.join(userDataPath, "settings.json");
    if (!fs.existsSync(settingsFilePath)) return { success: true, hasKey: false };
    const settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"));
    return { success: true, hasKey: !!(settings.tailscale && settings.tailscale.authKey) };
  } catch (e) {
    console.error("Failed to check Auth key presence:", e);
    return { success: false, message: e.message };
  }
});

// --- Tailscale API credentials of the coordinator (MEDfl network setup) ---
// An OAuth client { type: "oauth", client_id, client_secret } or an API access token { type: "api_key", api_key },
// encrypted with the OS keychain (safeStorage) when it is available
const readSettings = () => {
  const settingsFilePath = path.join(app.getPath("userData"), "settings.json");
  return fs.existsSync(settingsFilePath) ? JSON.parse(fs.readFileSync(settingsFilePath, "utf8")) : {};
};
const writeSettings = (settings) => {
  fs.writeFileSync(path.join(app.getPath("userData"), "settings.json"), JSON.stringify(settings, null, 2));
};

ipcMain.handle("tailscale-save-credentials", async (_event, credentials) => {
  try {
    const type = credentials?.type === "oauth" ? "oauth" : "api_key";
    const value =
      type === "oauth"
        ? { type, client_id: String(credentials.client_id || "").trim(), client_secret: String(credentials.client_secret || "").trim() }
        : { type, api_key: String(credentials?.api_key || "").trim() };
    if (type === "oauth" ? !value.client_id || !value.client_secret : !value.api_key) {
      return { success: false, message: "The credentials are incomplete" };
    }
    const encrypted = safeStorage.isEncryptionAvailable();
    const plain = JSON.stringify(value);
    const settings = readSettings();
    settings.tailscale = settings.tailscale || {};
    settings.tailscale.credentials = {
      encrypted,
      value: encrypted ? safeStorage.encryptString(plain).toString("base64") : Buffer.from(plain, "utf8").toString("base64"),
      savedAt: new Date().toISOString()
    };
    writeSettings(settings);
    return { success: true, encrypted };
  } catch (e) {
    console.error("Failed to save the Tailscale credentials:", e);
    return { success: false, message: e.message };
  }
});

ipcMain.handle("tailscale-get-credentials", async () => {
  try {
    const stored = readSettings().tailscale?.credentials;
    if (!stored?.value) return { success: true, credentials: null };
    const buffer = Buffer.from(stored.value, "base64");
    const credentials = JSON.parse(stored.encrypted ? safeStorage.decryptString(buffer) : buffer.toString("utf8"));
    return { success: true, credentials, encrypted: !!stored.encrypted, savedAt: stored.savedAt || null };
  } catch (e) {
    console.error("Failed to read the Tailscale credentials:", e);
    return { success: false, message: e.message, credentials: null };
  }
});

ipcMain.handle("tailscale-delete-credentials", async () => {
  try {
    const settings = readSettings();
    if (settings.tailscale?.credentials) {
      delete settings.tailscale.credentials;
      writeSettings(settings);
    }
    return { success: true };
  } catch (e) {
    console.error("Failed to delete the Tailscale credentials:", e);
    return { success: false, message: e.message };
  }
});

// Saves a text file (a MEDfl client setup script) where the user chooses
ipcMain.handle("medfl-save-text-file", async (_event, { defaultName, content }) => {
  const extension = path.extname(defaultName || "").slice(1);
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: "Save the setup script",
    defaultPath: path.join(app.getPath("downloads"), defaultName || "script.txt"),
    filters: extension ? [{ name: extension, extensions: [extension] }] : []
  });
  if (canceled || !filePath) return { success: false, canceled: true };
  fs.writeFileSync(filePath, content, "utf8");
  return { success: true, filePath };
});


  app.on("toggleDarkMode", () => {
    console.log("toggleDarkMode")
    mainWindow.webContents.send("toggleDarkMode")
  })

  if (isProd) {
    await mainWindow.loadURL("app://./index.html")
  } else {
    const port = process.argv[2]
    await mainWindow.loadURL(`http://localhost:${port}/`)
  }

  splashScreen?.destroy()
  mainWindow.maximize()
  mainWindow.show()
})()

ipcMain.handle("request", async (_, axios_request) => {
  const result = await axios(axios_request)
  return { data: result.data, status: result.status }
})

// Python environment handling
ipcMain.handle("getInstalledPythonPackages", async (event, pythonPath) => {
  return getInstalledPythonPackagesAsync(pythonPath)
})

ipcMain.handle("installMongoDB", async (event) => {
  // Check if MongoDB is installed
  let mongoDBInstalled = getMongoDBPath()
  if (mongoDBInstalled === null) {
    // If MongoDB is not installed, install it
    return installMongoDB()
  } else {
    return true
  }
})

ipcMain.handle("getBundledPythonEnvironment", async (event) => {
  return getBundledPythonEnvironment()
})

ipcMain.handle("installBundledPythonExecutable", async (event) => {
  // Check if Python is installed
  let pythonInstalled = getBundledPythonEnvironment()
  if (pythonInstalled === null) {
    // If Python is not installed, install it
    return installBundledPythonExecutable(mainWindow)
  } else {
    // Check if the required packages are installed
    let requirementsInstalled = checkPythonRequirements()
    if (requirementsInstalled) {
      return true
    } else {
      await installRequiredPythonPackages(mainWindow)
      return true
    }
  }
})

ipcMain.handle("checkRequirements", async (event) => {
  return checkRequirements()
})

ipcMain.handle("checkPythonRequirements", async (event) => {
  return checkPythonRequirements()
})

ipcMain.handle("checkMongoDBisInstalled", async (event) => {
  return getMongoDBPath()
})

ipcMain.on("restartApp", (event, data, args) => {
  app.relaunch()
  app.quit()
})

ipcMain.handle("checkMongoIsRunning", async (event) => {
  // Check if something is running on the port MEDconfig.mongoPort
  let port = MEDconfig.mongoPort
  let isRunning = false
  if (process.platform === "win32") {
    isRunning = exec(`netstat -ano | findstr :${port}`).toString().trim() !== ""
  } else if (process.platform === "darwin") {
    isRunning = exec(`lsof -i :${port}`).toString().trim() !== ""
  } else {
    isRunning = exec(`netstat -tuln | grep ${port}`).toString().trim() !== ""
  }

  return isRunning
})

let isQuitting = false

app.on("before-quit", async (event) => {
  if (isQuitting) return // Already handling quit
  
  event.preventDefault()
  isQuitting = true
  
  console.log("App quitting — cleaning up terminals and services...")
  
  try {
    // Wait for all PTY processes to exit gracefully (up to 3 seconds)
    // This prevents the node-pty SIGABRT crash caused by thread::join()
    // blocking during teardown when child processes haven't exited yet
    await terminalManager.cleanupAsync(3000)
  } catch (error) {
    console.error("Error during terminal cleanup:", error)
    // Fallback: force-kill synchronously
    terminalManager.cleanup()
  }
  
  // Stop MongoDB
  try {
    await stopMongoDB(mongoProcess)
  } catch (error) {
    console.warn("Error stopping MongoDB:", error)
  }
  
  // Stop the server
  if (MEDconfig.runServerAutomatically) {
    try {
      serverProcess.kill()
      console.log("serverProcess killed")
    } catch (error) {
      console.log("serverProcess already killed")
    }
  }
  
  console.log("Cleanup complete, quitting app")
  app.quit()
})

app.on("window-all-closed", () => {
  // On macOS, apps typically stay open until Cmd+Q.
  // On other platforms, close all windows to quit.
  if (process.platform !== "darwin") {
    app.quit()
  } else {
    app.quit()
  }
})

app.on("ready", async () => {
  if (MEDconfig.useReactDevTools) {
    await installExtension(REACT_DEVELOPER_TOOLS, {
      loadExtensionOptions: {
        allowFileAccess: true
      }
    })
  }
  // MEDfl standalone: auto-updates are off (the release repository is still the MEDomics one)
  if (AUTO_UPDATE_ENABLED) {
    autoUpdater.checkForUpdatesAndNotify()
  }
})

// Handle theme toggle
ipcMain.handle("toggle-theme", (event, theme) => {
  if (theme === "dark") {
    nativeTheme.themeSource = "dark"
  } else if (theme === "light") {
    nativeTheme.themeSource = "light"
  } else {
    nativeTheme.themeSource = "system"
  }
  return nativeTheme.shouldUseDarkColors
})

ipcMain.handle("get-theme", () => {
  return nativeTheme.themeSource // Return the themeSource instead of shouldUseDarkColors
})

// Forward nativeTheme updated event to renderer
nativeTheme.on("updated", () => {
  if (mainWindow && mainWindow.webContents) {
    mainWindow.webContents.send("theme-updated")
  }
})

// Terminal IPC Handlers
ipcMain.handle("terminal-create", async (event, options) => {
  try {
    // Ensure cwd is a string, not an object
    let cwd = options.cwd
    if (typeof cwd === "object" && cwd !== null) {
      // If cwd is an object, try to extract a path property or use a default
      cwd = cwd.path || cwd.workingDirectory || os.homedir()
    } else if (!cwd || typeof cwd !== "string") {
      // If cwd is null, undefined, or not a string, use home directory
      cwd = os.homedir()
    }

    const terminalInfo = terminalManager.createTerminal(options.terminalId, {
      cwd: cwd,
      cols: options.cols,
      rows: options.rows,
      useIPython: options.useIPython || false,
      shellPath: options.shellPath || null
    })

    // Set up event handlers for this terminal
    terminalManager.setupTerminalEventHandlers(options.terminalId, mainWindow)

    return terminalInfo
  } catch (error) {
    console.error("Failed to create terminal:", error)
    throw error
  }
})

// Clone an existing terminal - used for split terminal functionality
ipcMain.handle("terminal-clone", async (event, sourceTerminalId, newTerminalId, options) => {
  try {
    const terminalInfo = terminalManager.cloneTerminal(sourceTerminalId, newTerminalId, {
      cols: options.cols,
      rows: options.rows
    })

    // Set up event handlers for the cloned terminal
    terminalManager.setupTerminalEventHandlers(newTerminalId, mainWindow)

    return terminalInfo
  } catch (error) {
    console.error("Failed to clone terminal:", error)
    throw error
  }
})

ipcMain.on("terminal-input", (event, terminalId, data) => {
  terminalManager.writeToTerminal(terminalId, data)
})

ipcMain.on("terminal-resize", (event, terminalId, cols, rows) => {
  terminalManager.resizeTerminal(terminalId, cols, rows)
})

ipcMain.handle("terminal-kill", async (event, terminalId) => {
  terminalManager.killTerminal(terminalId)
})

ipcMain.handle("terminal-list", async () => {
  return terminalManager.getAllTerminals()
})

// Get current working directory of a terminal
ipcMain.handle("terminal-get-cwd", async (event, terminalId) => {
  return terminalManager.getCurrentWorkingDirectory(terminalId)
})

// Get available shell executables on this system
ipcMain.handle("terminal-get-available-shells", async () => {
  return terminalManager.getAvailableShells()
})

/**
 * @description Open a new window from an URL
 * @param {*} url The URL of the page to open
 * @returns {BrowserWindow} The new window
 */
function openWindowFromURL(url) {
  let window = new BrowserWindow({
    icon: path.join(__dirname, "../resources/MEDomicsLabWithShadowNoText100.png"),
    width: 700,
    height: 700,
    transparent: true,
    center: true
  })

  window.loadURL(url)
  window.once("ready-to-show", () => {
    window.show()
    window.focus()
  })
}

// Function to start MongoDB
function startMongoDB(workspacePath) {
  const mongoConfigPath = path.join(workspacePath, ".medomics", "mongod.conf")
  if (fs.existsSync(mongoConfigPath)) {
    console.log("Starting MongoDB with config: " + mongoConfigPath)
    let mongod = getMongoDBPath()
    if (process.platform !== "darwin") {
      mongoProcess = spawn(mongod, [
      "--config",
      mongoConfigPath,
      "--port",
      MEDconfig.mongoPort
    ])

    } else {
      if (fs.existsSync(getMongoDBPath())) {
        mongoProcess = spawn(getMongoDBPath(), ["--config", mongoConfigPath])
      } else {
        mongoProcess = spawn("/opt/homebrew/Cellar/mongodb-community/7.0.12/bin/mongod", ["--config", mongoConfigPath], { shell: true })
      }
    }
    mongoProcess.stdout.on("data", (data) => {
      console.log(`MongoDB stdout: ${data}`)
    })

    mongoProcess.stderr.on("data", (data) => {
      console.error(`MongoDB stderr: ${data}`)
    })

    mongoProcess.on("close", (code) => {
      console.log(`MongoDB process exited with code ${code}`)
    })

    mongoProcess.on("error", (err) => {
      console.error("Failed to start MongoDB: ", err)
      // reject(err)
    })
  } else {
    const errorMsg = `MongoDB config file does not exist: ${mongoConfigPath}`
    console.error(errorMsg)
  }
}

// Function to stop MongoDB
async function stopMongoDB(mongoProcess) {
  return new Promise((resolve, reject) => {
    if (mongoProcess) {
      mongoProcess.on("exit", () => {
        mongoProcess = null
        resolve()
      })
      try {
        mongoProcess.kill()
        resolve()
      } catch (error) {
        console.log("Error while stopping MongoDB ", error)
        // reject()
      }
    } else {
      resolve()
    }
  })
}


/**
 * @description Returns the path of the mongod installed in the app's home folder
 * (~/.medfl-app/mongodb in MEDfl standalone, ~/.medomics/mongodb otherwise).
 * In development mode, the MEDomics folder (~/.medomics/mongodb) is also checked so existing setups keep working.
 * @returns {String|null} The path to mongod, or null if it is not there
 */
function getHomeMongodPath() {
  const candidates = [path.join(getAppHomeDir(), "mongodb", "bin", "mongod")]
  if (process.env.NODE_ENV !== "production") {
    candidates.push(path.join(getLegacyHomeDir(), "mongodb", "bin", "mongod"))
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

export function getMongoDBPath() {
  if (process.platform === "win32") {
    // Check if mongod is in the process.env.PATH
    const paths = process.env.PATH.split(path.delimiter)
    for (let i = 0; i < paths.length; i++) {
      const binPath = path.join(paths[i], "mongod.exe")
      if (fs.existsSync(binPath)) {
        console.log("mongod found in PATH")
        return binPath
      }
    }
    // Check if mongod is in the default installation path on Windows - C:\Program Files\MongoDB\Server\<version to establish>\bin\mongod.exe
    const programFilesPath = process.env["ProgramFiles"]
    if (programFilesPath) {
      const mongoPath = path.join(programFilesPath, "MongoDB", "Server")
      // Check if the MongoDB directory exists
      if (!fs.existsSync(mongoPath)) {
        console.error("MongoDB directory not found")
        return null
      }
      const dirs = fs.readdirSync(mongoPath)
      for (let i = 0; i < dirs.length; i++) {
        const binPath = path.join(mongoPath, dirs[i], "bin", "mongod.exe")
        if (fs.existsSync(binPath)) {
          return binPath
        }
      }
    }
    console.error("mongod not found")
    return null
  } else if (process.platform === "darwin") {
    // Check if it is installed in the app's home folder (~/.medfl-app in MEDfl standalone, ~/.medomics otherwise)
    const homeMongod = getHomeMongodPath()
    if (homeMongod) {
      console.log("mongod found in " + homeMongod)
      return homeMongod
    }
    if (process.env.NODE_ENV !== "production") {
      // Check if mongod is in the process.env.PATH
      const paths = process.env.PATH.split(path.delimiter)
      for (let i = 0; i < paths.length; i++) {
        const binPath = path.join(paths[i], "mongod")
        if (fs.existsSync(binPath)) {
          console.log("mongod found in PATH")
          return binPath
        }
      }
      // Check if mongod is in the default installation path on macOS - /usr/local/bin/mongod
      const binPath = "/usr/local/bin/mongod"
      if (fs.existsSync(binPath)) {
        return binPath
      }
    }
    console.error("mongod not found")
    return null
  } else if (process.platform === "linux") {
    // Check if mongod is in the process.env.PATH
    const paths = process.env.PATH.split(path.delimiter)
    for (let i = 0; i < paths.length; i++) {
      console.log(`Checking for mongod in: index ${i}, path ${paths[i]}`)
      const binPath = path.join(paths[i], "mongod")
      console.log(`Checking if mongod exists at: ${binPath}`)
      if (fs.existsSync(binPath)) {
        return binPath
      }
    }
    console.error("mongod not found in PATH" + paths)
    // Check if mongod is in the default installation path on Linux - /usr/bin/mongod
    if (fs.existsSync("/usr/bin/mongod")) {
      return "/usr/bin/mongod"
    }

    // Check the tarball install location used by after-install.sh
    if (fs.existsSync("/usr/local/bin/mongod")) {
      return "/usr/local/bin/mongod"
    }

    if (fs.existsSync("/usr/local/lib/mongodb/bin/mongod")) {
      return "/usr/local/lib/mongodb/bin/mongod"
    }

    // Check the app's home folder (~/.medfl-app in MEDfl standalone, ~/.medomics otherwise)
    const homeMongod = getHomeMongodPath()
    if (homeMongod) {
      return homeMongod
    }
    return null
  } else {
    return "mongod"
  }
}
