/**
 * MEDfl standalone switch.
 *
 * When true, the interface shows only the Federated Learning module (MEDfl):
 * the other MEDomics modules (Input, Extraction, Exploratory, Learning, Evaluation,
 * MED3pa, Application) and their entry points are hidden. Their code is kept so that
 * this branch stays easy to merge with main; set this to false to show them again.
 *
 * The main (Electron) process has its own copy of this flag in main/utils/medflStandalone.js.
 */
export const MEDFL_STANDALONE = true

/** Scene/result file types of the other modules, not opened in the MEDfl app */
export const HIDDEN_MODULE_FILE_TYPES = ["medml", "medimg", "medeval", "medmodel"]

/**
 * Folder in the user's home where the app installs its components (Python environment, MongoDB).
 * Same value as APP_HOME_DIR_NAME in main/utils/medflStandalone.js.
 * Not to be confused with the ".medomics" folder inside each workspace, which is unchanged.
 */
export const APP_HOME_DIR_NAME = MEDFL_STANDALONE ? ".medfl-app" : ".medomics"
