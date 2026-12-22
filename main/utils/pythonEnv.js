import { app, dialog } from "electron"
import { getAppHomeDir, getLegacyHomeDir, PYTHON_REQUIREMENTS_FILE } from "./medflStandalone"
const fs = require("fs")
var path = require("path")
const util = require("util")
const { execSync } = require("child_process")
const exec = util.promisify(require("child_process").exec)

/**
 * Deletes the directory if it exists and is empty (e.g. left over by a failed Python installation).
 * Only lists the top level of the directory: walking the whole Python environment (more than 100k files)
 * at every call froze the main process when the Settings page asked for it every few seconds.
 * @param {string} directoryPath - The path to the directory to check and potentially delete.
 */
function deleteDirectoryIfEmpty(directoryPath) {
  try {
    if (fs.existsSync(directoryPath) && fs.readdirSync(directoryPath).length === 0) {
      fs.rmSync(directoryPath, { recursive: true, force: true })
      console.log(`Empty directory deleted: ${directoryPath}`)
    }
  } catch (error) {
    console.error(`Error processing directory ${directoryPath}:`, error.message)
  }
}

export function getPythonEnvironment(medCondaEnv = "med_conda_env") {
  // Returns the python environment
  let pythonEnvironment = process.env.MED_ENV

  // Retrieve the path to the conda environment from the settings file
  let userDataPath = app.getPath("userData")
  let settingsFilePath = path.join(userDataPath, "settings.json")
  let settingsFound = fs.existsSync(settingsFilePath)
  let settings = {}
  if (settingsFound) {
    let settings = JSON.parse(fs.readFileSync(settingsFilePath, "utf8"))
    // Check if the conda environment is defined in the settings file
    if (settings.condaPath !== undefined) {
      pythonEnvironment = settings.condaPath
    }
  }

  if (pythonEnvironment === undefined) {
    if (pythonEnvironment === undefined || pythonEnvironment === null) {
      let userPath = process.env.HOME
      let anacondaPath = getCondaPath(userPath)
      if (anacondaPath !== null) {
        // If a python environment is found, the path to the python executable is returned
        if (checkCondaEnvs(anacondaPath).includes(medCondaEnv)) {
          pythonEnvironment = getThePythonExecutablePath(anacondaPath, medCondaEnv)
        }
      }
    }
  }
  // If the python environment is found, the conda path is saved in the settings file if it is not already defined
  if (pythonEnvironment) {
    if (settingsFound && (settings.condaPath === undefined || settings.condaPath !== pythonEnvironment)) {
      settings.condaPath = pythonEnvironment
      fs.writeFileSync(settingsFilePath, JSON.stringify(settings))
    }
  }
  return pythonEnvironment
}

/**
 * @description Returns the path to the conda directory
 * @param {String} parentPath The path to the parent directory
 * @returns {String} The path to the conda directory
 */
function getCondaPath(parentPath) {
  let condaPath = null
  const possibleCondaPaths = ["anaconda3", "miniconda3", "anaconda", "miniconda", "Anaconda3", "Miniconda3", "Anaconda", "Miniconda"]
  condaPath = checkDirectories(parentPath, possibleCondaPaths)
  if (condaPath === null) {
    if (process.platform !== "win32") {
      let condaPathTemp = path.join(parentPath, "opt")
      condaPath = checkDirectories(condaPathTemp, possibleCondaPaths)
      if (condaPath === null) {
        condaPathTemp = path.join(parentPath, "bin")
        condaPath = checkDirectories(condaPathTemp, possibleCondaPaths)
      }
    } else {
      parentPath = "C:\\"
      let condaPathTemp = path.join(parentPath, "ProgramData")
      condaPath = checkDirectories(condaPathTemp, possibleCondaPaths)
      if (condaPath === null) {
        condaPathTemp = path.join(parentPath, "Program Files")
        condaPath = checkDirectories(condaPathTemp, possibleCondaPaths)
        if (condaPath === null) {
          condaPathTemp = path.join(parentPath, "Program Files (x86)")
          condaPath = checkDirectories(condaPathTemp, possibleCondaPaths)
        }
      }
    }
    if (process.platform == "darwin" && condaPath === null) {
      parentPath = "/opt/homebrew"
      condaPath = checkDirectories(parentPath, possibleCondaPaths)
    }
    if (condaPath === null && process.platform !== "darwin") {
      console.log("No conda environment found")
    }
  }
  return condaPath
}

/**
 * Checks if a list of directories exists from a parent directory
 * @param {String} parentPath The path to the parent directory
 * @param {Array} directories The list of directories to check
 * @returns {String} The path to the directory that exists
 */
function checkDirectories(parentPath, directories) {
  let directoryPath = null
  directories.forEach((directory) => {
    if (directoryPath === null) {
      let directoryPathTemp = path.join(parentPath, directory)
      console.log("directoryPathTemp: ", directoryPathTemp)
      if (fs.existsSync(directoryPathTemp)) {
        console.log("directoryPathTemp EXISTS: ", directoryPathTemp)
        directoryPath = directoryPathTemp
      }
    }
  })
  return directoryPath
}

/**
 * @description Returns the condas environments
 * @param {String} condaPath The path to the conda environment
 * @returns {Array} The condas environments
 */
function checkCondaEnvs(condaPath) {
  let envsPath = path.join(condaPath, "envs")
  let envs = []
  if (fs.existsSync(envsPath)) {
    envs = fs.readdirSync(envsPath)
  }
  return envs
}

/**
 * @description Returns the path to the python executable
 * @param {String} condaPath The path to the conda environment
 * @param {String} envName The name of the conda environment
 * @returns {String} The path to the python executable
 */
function getThePythonExecutablePath(condaPath, envName) {
  // Returns the path to the python executable
  let pythonExecutablePath = null
  if (process.platform == "win32") {
    pythonExecutablePath = path.join(condaPath, "envs", envName, "python.exe")
  } else {
    pythonExecutablePath = path.join(condaPath, "envs", envName, "bin", "python")
  }
  return pythonExecutablePath
}

/**
 * Python folder used in development mode: the app's home folder (~/.medfl-app/python) if it exists,
 * else the MEDomics one (~/.medomics/python) so existing development setups keep working,
 * else the "python" folder of the repository.
 * @returns {string} The path to the python folder
 */
function getDevPythonFolder() {
  const candidates = [path.join(getAppHomeDir(), "python"), path.join(getLegacyHomeDir(), "python")]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return path.join(process.cwd(), "python")
}

export function getBundledPythonEnvironment() {
  let pythonEnvironment = null

  let bundledPythonPath = null

  if (process.env.NODE_ENV === "production") {
    // The app's home folder (~/.medfl-app in MEDfl standalone, ~/.medomics otherwise)
    let medomicsPath = getAppHomeDir()

    // Create the app's home folder if it does not exist
    if (!fs.existsSync(medomicsPath)) {
      fs.mkdirSync(medomicsPath)
    }

    bundledPythonPath = path.join(medomicsPath, "python")
  } else {
    bundledPythonPath = getDevPythonFolder()
  }

  // Check if the python folder is empty, if yes, delete it
  deleteDirectoryIfEmpty(bundledPythonPath)

  pythonEnvironment = path.join(bundledPythonPath, "bin", "python")
  if (process.platform == "win32") {
    pythonEnvironment = path.join(bundledPythonPath, "python.exe")
  }
  if (!fs.existsSync(pythonEnvironment)) {
    pythonEnvironment = null
  }
  return pythonEnvironment
}

export async function installRequiredPythonPackages(mainWindow) {
  let requirementsFileName = PYTHON_REQUIREMENTS_FILE
  // The bundled Python (it was undefined here before, which made this function throw)
  const pythonExecutablePath = getBundledPythonEnvironment()
  if (process.env.NODE_ENV === "production") {
    installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.resourcesPath, "pythonEnv", requirementsFileName))
  } else {
    installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.cwd(), "pythonEnv", requirementsFileName))
  }
}

/**
 * Normalizes a Python package name like pip does (PEP 503): case-insensitive, "-", "_" and "." are equivalent.
 * @param {String} name - The package name
 * @returns {String} The normalized name
 */
function normalizePythonPackageName(name) {
  return name.trim().toLowerCase().replace(/[-_.]+/g, "-")
}

function comparePythonInstalledPackages(pythonPackages, requirements) {
  let missingPackages = []
  for (let i = 0; i < requirements.length; i++) {
    // Ignore comments ("# ...", also at the end of a line)
    let requirement = requirements[i].split("#")[0].trim()
    if (requirement === "") continue
    let requirementParts = requirement.split("==")
    // Remove extras, e.g. "flwr[simulation]" -> "flwr"
    let requirementName = requirementParts[0].replace(/\[.*\]/, "").trim()
    let requirementVersion = requirementParts[1] ? requirementParts[1].trim() : undefined
    let found = false
    for (let j = 0; j < pythonPackages.length; j++) {
      let pythonPackage = pythonPackages[j]
      if (normalizePythonPackageName(pythonPackage.name) === normalizePythonPackageName(requirementName) && (requirementVersion === undefined || pythonPackage.version === requirementVersion)) {
        found = true
        break
      }
    }
    if (!found) {
      missingPackages.push({ name: requirementName, version: requirementVersion })
    }
  }
  // console.log("Missing packages: " + JSON.stringify(missingPackages))
  return missingPackages
}

export function checkPythonRequirements(pythonPath = null, requirementsFilePath = null) {
  let pythonRequirementsMet = false
  if (pythonPath === null) {
    // pythonPath = getPythonEnvironment()
    pythonPath = getBundledPythonEnvironment()
  }
  if (requirementsFilePath === null) {
    if (process.env.NODE_ENV === "production") {
      requirementsFilePath = path.join(process.resourcesPath, "pythonEnv", PYTHON_REQUIREMENTS_FILE)
    } else {
      requirementsFilePath = path.join(process.cwd(), "pythonEnv", PYTHON_REQUIREMENTS_FILE)
    }
  }
  let pythonPackages = getInstalledPythonPackages(pythonPath)
  let requirements = fs.readFileSync(requirementsFilePath, "utf8").split("\n")
  // # Remove empty lines and \r
  requirements = requirements.filter((line) => line.trim() !== "")
  requirements = requirements.map((line) => line.replace("\r", ""))

  let missingPackages = comparePythonInstalledPackages(pythonPackages, requirements)
  if (missingPackages.length === 0) {
    pythonRequirementsMet = true
  }
  return pythonRequirementsMet
}

export function getInstalledPythonPackages(pythonPath = null) {
  let pythonPackages = []
  if (pythonPath === null) {
    pythonPath = getPythonEnvironment()
  }

  let pythonPackagesOutput = ""
  try {
    pythonPackagesOutput = execSync(`${pythonPath} -m pip list --format=json`).toString()
  } catch (error) {
    console.warn("Error retrieving python packages:", error)
  }
  try {
    pythonPackages = JSON.parse(pythonPackagesOutput)
  } catch (error) {
    console.warn(error)
  }
  return pythonPackages
}

/**
 * Same as getInstalledPythonPackages, without blocking the main process while pip runs
 * @param {string} pythonPath - The python executable (default: the python environment of the settings)
 * @returns {Promise<Array>} the installed packages ({ name, version })
 */
export async function getInstalledPythonPackagesAsync(pythonPath = null) {
  if (pythonPath === null) {
    pythonPath = getPythonEnvironment()
  }
  try {
    const { stdout } = await exec(`"${pythonPath}" -m pip list --format=json`, { maxBuffer: 10 * 1024 * 1024 })
    return JSON.parse(stdout)
  } catch (error) {
    console.warn("Error retrieving python packages:", error)
    return []
  }
}

export async function installPythonPackage(mainWindow, pythonPath, packageName = null, requirementsFilePath = null) {
  console.log("Installing python package: ", packageName, requirementsFilePath, " with pythonPath: ", pythonPath)
  let execSyncResult = null
  let pipUpgradePromise = exec(`${pythonPath} -m pip install --upgrade pip`)
  execCallbacksForChildWithNotifications(pipUpgradePromise.child, "Python pip Upgrade", mainWindow)
  await pipUpgradePromise
  if (requirementsFilePath !== null) {
    let installPythonPackagePromise = exec(`${pythonPath} -m pip install -r ${requirementsFilePath}`)
    execCallbacksForChildWithNotifications(installPythonPackagePromise.child, "Python Package Installation from requirements", mainWindow)
    await installPythonPackagePromise
  } else {
    let installPythonPackagePromise = exec(`${pythonPath} -m pip install ${packageName}`)
    execCallbacksForChildWithNotifications(installPythonPackagePromise.child, "Python Package Installation", mainWindow)
    await installPythonPackagePromise
  }
}

export function execCallbacksForChildWithNotifications(child, id, mainWindow) {
  mainWindow.webContents.send("notification", { id: id, message: `Starting...`, header: `${id} in progress` })
  child.stdout.on("data", (data) => {
    mainWindow.webContents.send("notification", { id: id, message: `stdout: ${data}`, header: `${id} in progress` })
  })
  child.stderr.on("data", (data) => {
    mainWindow.webContents.send("notification", { id: id, message: `stderr: ${data}`, header: `${id} Error` })
  })
  child.on("close", (code) => {
    mainWindow.webContents.send("notification", { id: id, message: `${id} exited with code ${code}`, header: `${id} Finished` })
  })
}

function getHomePath() {
  let homePath = null
  if (process.platform === "win32") {
    homePath = process.env.USERPROFILE
  } else {
    homePath = process.env.HOME
  }
  return homePath
}

export async function installBundledPythonExecutable(mainWindow) {
  let bundledPythonPath = null

  let medomicsPath = null
  let pythonParentFolderExtractString = ""
  if (process.env.NODE_ENV === "production") {
    // The app's home folder (~/.medfl-app in MEDfl standalone, ~/.medomics otherwise)
    medomicsPath = getAppHomeDir()
    pythonParentFolderExtractString = medomicsPath
    let pythonPath = path.join(medomicsPath, "python")
    // Check if the .medomics directory exists
    if (fs.existsSync(medomicsPath)) {
      // Check if the python directory exists
      if (fs.existsSync(pythonPath)) {
        bundledPythonPath = pythonPath
      } else {
        fs.mkdirSync(pythonPath)
      }
    } else {
      // Create the .medomics directory
      fs.mkdirSync(medomicsPath)
      fs.mkdirSync(pythonPath)
    }
    bundledPythonPath = pythonPath
  } else {
    bundledPythonPath = getDevPythonFolder()
    pythonParentFolderExtractString = bundledPythonPath.split("python")[0]
  }
  // Check if the python executable is already installed
  let pythonExecutablePath = null
  if (process.platform == "win32") {
    pythonExecutablePath = path.join(bundledPythonPath, "python.exe")
  } else {
    pythonExecutablePath = path.join(bundledPythonPath, "bin", "python")
  }
  if (!fs.existsSync(pythonExecutablePath)) {
    // If the python executable is not installed, download the python executable
    if (process.platform == "win32") {
      // Download the python executable
      let url = "https://github.com/indygreg/python-build-standalone/releases/download/20240224/cpython-3.9.18+20240224-x86_64-pc-windows-msvc-shared-install_only.tar.gz"
      let outputFileName = "cpython-3.9.18+20240224-x86_64-pc-windows-msvc-shared-install_only.tar.gz"

      let downloadPromise = exec(`wget ${url} -O ${outputFileName}`, { shell: "powershell.exe" })

      execCallbacksForChildWithNotifications(downloadPromise.child, "Python Downloading", mainWindow)

      const { stdout, stderr } = await downloadPromise
      let extractCommand = `tar -xvf ${outputFileName} -C ${pythonParentFolderExtractString}`
      let extractionPromise = exec(extractCommand, { shell: "powershell.exe" })
      execCallbacksForChildWithNotifications(extractionPromise.child, "Python Exec. Extracting", mainWindow)

      const { stdout: extrac, stderr: extracErr } = await extractionPromise

      // Install the required python packages
      if (process.env.NODE_ENV === "production") {
        installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.cwd(), "resources", "pythonEnv", PYTHON_REQUIREMENTS_FILE))
      } else {
        installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.cwd(), "pythonEnv", PYTHON_REQUIREMENTS_FILE))
      }
      let removeCommand = `rm ${outputFileName}`
      let removePromise = exec(removeCommand, { shell: "powershell.exe" })
      execCallbacksForChildWithNotifications(removePromise.child, "Python Exec. Removing", mainWindow)
      const { stdout: remove, stderr: removeErr } = await removePromise
    } else if (process.platform == "darwin") {
      // Download the right python executable (arm64 or x86_64)
      let isArm64 = process.arch === "arm64"
      let file = "cpython-3.9.18+20240224-x86_64-apple-darwin-install_only.tar.gz"
      if (isArm64) {
        file = `cpython-3.9.18+20240224-aarch64-apple-darwin-install_only.tar.gz`
      }

      let url = `https://github.com/indygreg/python-build-standalone/releases/download/20240224/${file}`
      // Download into the app's home folder: the working directory of an app opened from the Finder is "/", which is not writable
      let downloadPath = path.join(pythonParentFolderExtractString, file)
      let downloadPromise = exec(`curl -fsSL -o "${downloadPath}" "${url}"`)
      execCallbacksForChildWithNotifications(downloadPromise.child, "Python Downloading", mainWindow)
      const { stdout, stderr } = await downloadPromise

      // Extract the python executable
      let extractionPromise = exec(`tar -xvf "${downloadPath}" -C "${pythonParentFolderExtractString}"`)
      execCallbacksForChildWithNotifications(extractionPromise.child, "Python Exec. Extracting", mainWindow)
      const { stdout: extrac, stderr: extracErr } = await extractionPromise

      // Remove the downloaded file
      let removePromise = exec(`rm -f "${downloadPath}"`)
      execCallbacksForChildWithNotifications(removePromise.child, "Python Exec. Removing", mainWindow)
      const { stdout: remove, stderr: removeErr } = await removePromise

      // Install the required python packages (same file as the other platforms)
      if (process.env.NODE_ENV === "production") {
        installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.resourcesPath, "pythonEnv", PYTHON_REQUIREMENTS_FILE))
      } else {
        installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.cwd(), "pythonEnv", PYTHON_REQUIREMENTS_FILE))
      }
    } else if (process.platform == "linux") {
      // Download the right python executable (arm64 or x86_64)
      // https://github.com/indygreg/python-build-standalone/releases/download/20240224/cpython-3.9.18+20240224-x86_64_v4-unknown-linux-gnu-install_only.tar.gz      let file = "cpython-3.9.18+20240224-x86_64_v4-unknown-linux-gnu-install_only.tar.gz"
      let file = "cpython-3.9.18+20240224-x86_64_v3-unknown-linux-gnu-install_only.tar.gz"
      if (process.arch === "arm64") {
        file = "cpython-3.9.18+20240224-aarch64-unknown-linux-gnu-install_only.tar.gz"
      }

      let url = `https://github.com/indygreg/python-build-standalone/releases/download/20240224/${file}`

      // Download the python executable
      let downloadPromise = exec(`wget ${url} -P ${pythonParentFolderExtractString}`)
      execCallbacksForChildWithNotifications(downloadPromise.child, "Python Downloading", mainWindow)
      const { stdout: download, stderr: downlaodErr } = await downloadPromise
      // Extract the python executable
      let extractCommand = `tar -xvf ${path.join(pythonParentFolderExtractString, file)} -C ${pythonParentFolderExtractString}`
      let extractionPromise = exec(extractCommand)
      execCallbacksForChildWithNotifications(extractionPromise.child, "Python Exec. Extracting", mainWindow)
      const { stdout: extrac, stderr: extracErr } = await extractionPromise

      // Remove the downloaded file
      let removeCommand = `rm ${path.join(pythonParentFolderExtractString, file)}`
      let removePromise = exec(removeCommand)
      execCallbacksForChildWithNotifications(removePromise.child, "Python Exec. Removing", mainWindow)
      const { stdout: remove, stderr: removeErr } = await removePromise

      console.log("pythonExecutablePath: ", pythonExecutablePath)
      console.log("process.cwd(): ", process)
      console.log("process.resourcesPath: ", process.resourcesPath)
      // Install the required python packages
      if (process.env.NODE_ENV === "production") {
        installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.resourcesPath, "pythonEnv", PYTHON_REQUIREMENTS_FILE))
      } else {
        installPythonPackage(mainWindow, pythonExecutablePath, null, path.join(process.cwd(), "pythonEnv", PYTHON_REQUIREMENTS_FILE))
      }
    }
  }
}
