/**
 * MEDfl standalone switch for the main (Electron) process.
 * Keep it in sync with renderer/utilities/medflStandalone.js.
 */
const os = require("os")
const path = require("path")

export const MEDFL_STANDALONE = true

/** Name of the application shown in the menus and dialogs */
export const APP_DISPLAY_NAME = MEDFL_STANDALONE ? "MEDfl" : "MEDomics"

/** Documentation opened from the Help menu */
export const MEDFL_DOCS_URL = MEDFL_STANDALONE ? "https://medomicslab.gitbook.io/medfl-app-docs" : "https://medomics-udes.gitbook.io/medomics-docs"

/**
 * Auto-updates are turned off in standalone mode: the publish target is still the
 * MEDomics release repository, so an update would install MEDomics instead of MEDfl.
 */
export const AUTO_UPDATE_ENABLED = !MEDFL_STANDALONE

/**
 * Folder in the user's home where the app installs its components (Python environment, MongoDB).
 * MEDfl uses its own folder so that it never shares a Python environment with a MEDomics installation.
 * Not to be confused with the ".medomics" folder inside each workspace (mongod.conf, ...), which is unchanged.
 */
export const APP_HOME_DIR_NAME = MEDFL_STANDALONE ? ".medfl-app" : ".medomics"

/** Folder used by MEDomics; only used as a fallback in development mode */
export const LEGACY_HOME_DIR_NAME = ".medomics"

/** @returns {string} Absolute path of the app's home folder, e.g. ~/.medfl-app */
export function getAppHomeDir() {
  return path.join(os.homedir(), APP_HOME_DIR_NAME)
}

/** @returns {string} Absolute path of the MEDomics home folder (~/.medomics), for development fallbacks */
export function getLegacyHomeDir() {
  return path.join(os.homedir(), LEGACY_HOME_DIR_NAME)
}

/**
 * Python requirements installed by the first setup (file in pythonEnv/).
 * The MEDfl app installs only what MEDfl needs: merged_requirements.txt (all MEDomics modules)
 * cannot be installed together with MEDfl (PyCaret 3.1 needs numpy<1.24, MEDfl needs numpy>=1.26).
 */
export const PYTHON_REQUIREMENTS_FILE = MEDFL_STANDALONE ? "medfl_requirements.txt" : "merged_requirements.txt"
