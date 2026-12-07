/**
 * Post-training options of the MEDfl scenes (simulation and real world): federated SHAP, holdout test,
 * threshold optimization and saving the final model.
 *
 * They replace the former Federated SHAP / Holdout Test / Federated Holdout nodes. The run payload keeps the
 * keys those nodes produced (flShapNode, flHoldoutNode, flRwHoldoutNode), so the Python side reads them as before.
 */

// Centralized: one holdout file tests the final model. Federated: each client tests it on its own holdout file
// (selected on the Client node) and the results are aggregated.
export const HOLDOUT_MODES = { centralized: "Centralized", federated: "Federated" }

// Sent to the Python side in the holdout settings (rw_holdout.py and run_fl_pipeline_copy.py read them)
export const THRESHOLD_SOURCES = { manual: "Manual", optimized: "Optimized on validation data" }
// same labels as threshold_selection.py
export const THRESHOLD_CRITERIA = { youden: "Youden's J", targetSensitivity: "Target sensitivity" }

// simulation: the holdout datasets are picked from DATA/holdout, so they are never mixed up with the training files
export const HOLDOUT_FOLDER = "holdout"
// real world: name of the holdout csv in the data folder of each client
export const DEFAULT_HOLDOUT_FILE = "holdout.csv"
// real world: the saved final models go in EXPERIMENTS/FL/Models/<this folder>/<model name>/
export const REAL_WORLD_MODELS_FOLDER = "RealWorld"

// node types and boxes of the former post-training nodes, removed from the scenes when they are loaded
const LEGACY_SHAP_TYPES = ["flShapNode"]
const LEGACY_HOLDOUT_TYPES = ["flHoldoutNode", "flRwHoldoutNode"]
const LEGACY_BOX_IDS = ["box-explainability", "box-evaluation"]
const LEGACY_BOX_NAMES = ["explainability", "evaluation"]

/**
 * Default post-training options: everything off except saving the model in a simulation,
 * which is what a scene without the former Holdout Test node did (the real-world runs did not save it).
 * @param {boolean} realWorld real-world scene
 */
export const defaultPostTraining = (realWorld) => ({
  shap: {
    enabled: false,
    settings: {
      includeClientResults: true,
      showAdvancedSettings: false,
      explainer: "gradient",
      dataSplit: "validation",
      backgroundSize: 100,
      explanationSize: 500,
      minimumSamples: 10
    }
  },
  holdout: {
    enabled: false,
    settings: realWorld
      ? { holdoutFileName: DEFAULT_HOLDOUT_FILE, threshold: 0.5, minimumSamples: 10, includeClientResults: true, numBins: 100 }
      : { mode: HOLDOUT_MODES.centralized, threshold: 0.5, minimumSamples: 10, includeClientResults: true }
  },
  threshold: {
    enabled: false,
    settings: { thresholdCriterion: THRESHOLD_CRITERIA.youden, targetSensitivity: 0.9 }
  },
  saveModel: { enabled: !realWorld, settings: { modelName: "" } }
})

/**
 * Fills the missing options of a saved post-training object with the defaults
 */
export const normalizePostTraining = (postTraining, realWorld) => {
  const defaults = defaultPostTraining(realWorld)
  const result = {}
  Object.keys(defaults).forEach((key) => {
    const saved = postTraining?.[key] || {}
    result[key] = {
      enabled: saved.enabled ?? defaults[key].enabled,
      settings: { ...defaults[key].settings, ...(saved.settings || {}) }
    }
  })
  return result
}

const isLegacyBox = (node) => LEGACY_BOX_IDS.includes(node.id) || (node.type === "boxNode" && LEGACY_BOX_NAMES.includes(String(node.name || "").toLowerCase()))

const pick = (settings, keys) => {
  const result = {}
  keys.forEach((key) => {
    if (settings?.[key] !== undefined) result[key] = settings[key]
  })
  return result
}

/**
 * Reads the post-training options of a scene and removes the former SHAP / holdout nodes and their boxes.
 * A scene saved before the Post-training options gets its options from those nodes.
 * @param {Object} scene the loaded scene (nodes, edges, intersections, postTraining)
 * @param {boolean} realWorld real-world scene
 * @returns {{scene: Object, postTraining: Object, migrated: boolean, warnings: string[]}}
 */
export const migrateScene = (scene, realWorld) => {
  const nodes = Object.values(scene?.nodes || [])
  const shapNodes = nodes.filter((node) => LEGACY_SHAP_TYPES.includes(node.type))
  const holdoutNodes = nodes.filter((node) => LEGACY_HOLDOUT_TYPES.includes(node.type))
  const removedIds = new Set([...shapNodes, ...holdoutNodes, ...nodes.filter(isLegacyBox)].map((node) => node.id))
  const warnings = []

  let postTraining
  if (scene?.postTraining) {
    postTraining = normalizePostTraining(scene.postTraining, realWorld)
  } else {
    postTraining = defaultPostTraining(realWorld)

    if (shapNodes.length) {
      postTraining.shap.enabled = true
      postTraining.shap.settings = { ...postTraining.shap.settings, ...(shapNodes[0].data?.internal?.settings || {}) }
      if (shapNodes.length > 1) warnings.push("This scene had several Federated SHAP nodes: the settings of the first one are now used for every configuration.")
    }

    if (holdoutNodes.length) {
      const settings = holdoutNodes[0].data?.internal?.settings || {}
      postTraining.holdout.enabled = true
      const holdoutKeys = realWorld
        ? ["holdoutFileName", "threshold", "minimumSamples", "includeClientResults", "numBins"]
        : ["mode", "file", "threshold", "minimumSamples", "includeClientResults"]
      postTraining.holdout.settings = { ...postTraining.holdout.settings, ...pick(settings, holdoutKeys) }

      if (String(settings.thresholdSource || "").toLowerCase().startsWith("optimized")) {
        postTraining.threshold.enabled = true
        postTraining.threshold.settings = { ...postTraining.threshold.settings, ...pick(settings, ["thresholdCriterion", "targetSensitivity"]) }
      }
      if (!realWorld) {
        postTraining.saveModel.enabled = String(settings.saveModel ?? true).toLowerCase() !== "false"
        postTraining.saveModel.settings.modelName = settings.modelName || ""
      }
      if (holdoutNodes.length > 1) warnings.push("This scene had several holdout nodes: the settings of the first one are now used for every configuration.")
    }
  }

  const migrated = removedIds.size > 0
  const cleanScene = migrated
    ? {
        ...scene,
        nodes: nodes.filter((node) => !removedIds.has(node.id)),
        edges: (scene.edges || []).filter((edge) => !removedIds.has(edge.source) && !removedIds.has(edge.target)),
        intersections: (scene.intersections || []).filter((int) => !removedIds.has(int.sourceId) && !removedIds.has(int.targetId))
      }
    : scene

  return { scene: cleanScene, postTraining, migrated: shapNodes.length + holdoutNodes.length > 0, warnings }
}

const thresholdFields = (postTraining) =>
  postTraining.threshold.enabled
    ? {
        thresholdSource: THRESHOLD_SOURCES.optimized,
        thresholdCriterion: postTraining.threshold.settings.thresholdCriterion,
        targetSensitivity: postTraining.threshold.settings.targetSensitivity
      }
    : { thresholdSource: THRESHOLD_SOURCES.manual }

/**
 * Entries added to every configuration sent to the backend, under the keys of the former nodes
 * @param {Object} postTraining the post-training options
 * @param {boolean} realWorld real-world scene
 */
export const buildPostTrainingConfig = (postTraining, realWorld) => {
  const pt = normalizePostTraining(postTraining, realWorld)
  const config = {}
  if (pt.shap.enabled) config.flShapNode = { ...pt.shap.settings }
  const saving = { saveModel: pt.saveModel.enabled, modelName: pt.saveModel.settings.modelName || "" }
  config.flModelSaving = saving

  if (realWorld) {
    if (pt.holdout.enabled) {
      config.flRwHoldoutNode = { ...pt.holdout.settings, ...thresholdFields(pt) }
    } else if (pt.threshold.enabled) {
      // MEDfl chooses the threshold during the final-round holdout step: it runs without holdout files
      // (the clients only send their validation histograms) and the app keeps only the threshold selection
      config.flRwHoldoutNode = {
        thresholdOnly: true,
        holdoutFileName: "",
        threshold: 0.5,
        minimumSamples: pt.holdout.settings.minimumSamples,
        numBins: pt.holdout.settings.numBins,
        includeClientResults: false,
        ...thresholdFields(pt)
      }
    }
  } else {
    // the holdout entry also carries the threshold and saving options, as the former Holdout Test node did
    if (pt.holdout.enabled) config.flHoldoutNode = { ...pt.holdout.settings, ...thresholdFields(pt), ...saving }
    if (pt.threshold.enabled) config.flThresholdNode = { ...pt.threshold.settings }
  }
  return config
}

const inOpenUnitInterval = (value) => {
  const number = Number(value)
  return value !== "" && value !== null && value !== undefined && Number.isFinite(number) && number > 0 && number < 1
}

/**
 * Problems that prevent running the scene with these post-training options
 * @returns {string[]} the error messages (empty when the options are valid)
 */
export const validatePostTraining = (postTraining, realWorld) => {
  const pt = normalizePostTraining(postTraining, realWorld)
  const errors = []

  if (pt.holdout.enabled) {
    const holdout = pt.holdout.settings
    if (realWorld) {
      const fileName = String(holdout.holdoutFileName || "").trim()
      if (!fileName.toLowerCase().endsWith(".csv")) errors.push("Holdout test: the holdout file must be a .csv file")
      else if (fileName === "dataset.csv") errors.push("Holdout test: dataset.csv is the training dataset of the clients")
    } else if (holdout.mode !== HOLDOUT_MODES.federated && !holdout.file?.path) {
      errors.push(`Holdout test: select a holdout dataset (from DATA/${HOLDOUT_FOLDER})`)
    }
    if (!pt.threshold.enabled && !inOpenUnitInterval(holdout.threshold)) errors.push("Holdout test: the decision threshold must be between 0 and 1")
  }

  if (pt.threshold.enabled && pt.threshold.settings.thresholdCriterion === THRESHOLD_CRITERIA.targetSensitivity && !inOpenUnitInterval(pt.threshold.settings.targetSensitivity)) {
    errors.push("Threshold optimization: the target sensitivity must be between 0 and 1")
  }
  return errors
}

/**
 * Number of active options, shown on the Post-training options button
 */
export const countEnabled = (postTraining) => Object.values(postTraining || {}).filter((option) => option?.enabled).length
