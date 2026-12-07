import React, { useContext, useEffect, useState } from "react"
import Path from "path"
import fs from "fs"
import { Button } from "primereact/button"
import { Message } from "primereact/message"
import FlInput from "../flInput"
import { DataContext } from "../../workspace/dataContext"
import { MEDDataObject } from "../../workspace/NewMedDataObject"
import { HOLDOUT_FOLDER, HOLDOUT_MODES, REAL_WORLD_MODELS_FOLDER, THRESHOLD_CRITERIA, countEnabled, normalizePostTraining, validatePostTraining } from "./postTraining"

const noWarning = () => {}

// Kind of data a step reads (or writes): one color each, so training data and holdout data are never confused
const DATA_KINDS = {
  training: { tag: "Data", color: "#0d6efd", background: "#e7f1ff" },
  holdout: { tag: "Data", color: "#b45309", background: "#fff4e5" },
  output: { tag: "Output", color: "#198754", background: "#e8f5ee" }
}

/**
 * The data a step uses, shown right under its title
 */
const DataBadge = ({ kind, label, detail, dimmed }) => {
  const style = DATA_KINDS[kind]
  return (
    <div
      className="rounded my-1"
      style={{ borderLeft: `3px solid ${style.color}`, background: style.background, padding: "4px 8px", opacity: dimmed ? 0.6 : 1 }}
    >
      <span className="small fw-bold text-uppercase me-2" style={{ color: style.color, letterSpacing: "0.04em" }}>
        {style.tag}
      </span>
      <span className="small fw-semibold" style={{ wordBreak: "break-word" }}>
        {label}
      </span>
      {detail && <div className="small text-muted">{detail}</div>}
    </div>
  )
}

/**
 * The little (i) button: shows or hides the details of a step or a choice
 */
const InfoButton = ({ label, open, onClick, color }) => (
  <button
    type="button"
    className="btn btn-link p-0 ms-1 d-inline-flex align-items-center"
    style={{ lineHeight: 1, textDecoration: "none" }}
    aria-label={`${open ? "Hide" : "Show"} details: ${label}`}
    aria-expanded={open}
    title={open ? "Hide details" : "Show details"}
    onClick={(e) => {
      e.preventDefault()
      e.stopPropagation()
      onClick()
    }}
    onKeyDown={(e) => e.stopPropagation()}
  >
    <i className="pi pi-info-circle" style={{ fontSize: "0.85rem", color: open ? color : "#6c757d" }} />
  </button>
)

const InfoBox = ({ children }) => (
  <div className="small rounded my-1" style={{ background: "#f8f9fa", border: "1px solid #e9ecef", padding: "6px 8px", color: "#495057" }}>
    {children}
  </div>
)

/**
 * One step of the post-training pipeline: number, switch, data used, details behind the (i) button, and its settings when it is on
 */
const StepSection = ({ id, step, title, info, data, enabled, onToggle, isLast, footer, children }) => {
  const [showInfo, setShowInfo] = useState(false)
  const color = DATA_KINDS[data.kind].color
  return (
    <div className="d-flex" style={{ gap: 10 }}>
      <div className="d-flex flex-column align-items-center" style={{ width: 26, flexShrink: 0 }}>
        <div
          className="d-flex align-items-center justify-content-center fw-bold small rounded-circle"
          style={{ width: 26, height: 26, flexShrink: 0, background: enabled ? color : "#e9ecef", color: enabled ? "#fff" : "#6c757d" }}
        >
          {step}
        </div>
        {!isLast && <div style={{ flex: 1, width: 2, minHeight: 12, background: "#dee2e6" }} />}
      </div>
      <div style={{ flex: 1, minWidth: 0, paddingBottom: isLast ? 0 : 14 }}>
        <div className="d-flex justify-content-between align-items-center" style={{ minHeight: 26 }}>
          <div className="d-flex align-items-center">
            <label className="fw-semibold mb-0" htmlFor={id} style={{ color: enabled ? undefined : "#6c757d" }}>
              {title}
            </label>
            <InfoButton label={title} open={showInfo} onClick={() => setShowInfo(!showInfo)} color={color} />
          </div>
          <div className="form-check form-switch mb-0">
            <input className="form-check-input" type="checkbox" role="switch" id={id} checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
          </div>
        </div>
        {showInfo && <InfoBox>{info}</InfoBox>}
        <DataBadge {...data} dimmed={!enabled} />
        {enabled && children && <div className="mt-2">{children}</div>}
        {footer}
      </div>
    </div>
  )
}

/**
 * Data used by each step, from the current settings
 */
const stepData = (options, realWorld) => {
  const holdout = options.holdout.settings
  let holdoutData
  if (realWorld) {
    holdoutData = { label: `${holdout.holdoutFileName || "(no file name)"} on each client`, detail: "Tested on the clients · never used for training" }
  } else if (holdout.mode === HOLDOUT_MODES.federated) {
    holdoutData = { label: "Each client's holdout file (set on its Client node)", detail: "Tested on the clients · never used for training" }
  } else {
    const fileName = holdout.file?.name || (holdout.file?.path ? Path.basename(holdout.file.path) : "")
    holdoutData = { label: fileName || `No file selected (DATA/${HOLDOUT_FOLDER})`, detail: "Tested on the server only · never used for training" }
  }
  return {
    threshold: {
      kind: "training",
      label: realWorld ? "Clients' learning set" : "Training clients' learning set",
      detail: "Train + validation + test splits, never the holdout"
    },
    holdout: { kind: "holdout", ...holdoutData },
    shap: { kind: "training", label: `Clients' ${options.shap.settings.dataSplit || "validation"} split`, detail: "Computed on the clients" },
    saveModel: {
      kind: "output",
      label: realWorld ? `EXPERIMENTS/FL/Models/${REAL_WORLD_MODELS_FOLDER}` : "EXPERIMENTS/FL/Models",
      detail: "Final model of each configuration"
    }
  }
}

// between step 2 and 3: the optimized threshold goes to the holdout test
const ThresholdToHoldoutLink = () => (
  <div className="small fw-semibold mt-1" style={{ color: DATA_KINDS.training.color }}>
    <i className="pi pi-arrow-down me-1" style={{ fontSize: "0.75rem" }} />
    The chosen threshold is used by the holdout test (step 3)
  </div>
)

const Switch = ({ id, label, checked, onChange }) => (
  <div className="form-check form-switch m-2">
    <input className="form-check-input" type="checkbox" role="switch" id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <label className="form-check-label" htmlFor={id}>
      {label}
    </label>
  </div>
)

const ShapSettings = ({ settings, set }) => (
  <>
    <Switch id="pt-shap-clients" label="Include client results" checked={settings.includeClientResults ?? true} onChange={(v) => set("includeClientResults", v)} />
    <Switch id="pt-shap-advanced" label="Advanced SHAP configuration" checked={settings.showAdvancedSettings ?? false} onChange={(v) => set("showAdvancedSettings", v)} />
    {settings.showAdvancedSettings && (
      <>
        <FlInput
          name="Explainer"
          currentValue={settings.explainer}
          onInputChange={(v) => set("explainer", v.value)}
          settingInfos={{ type: "string", tooltip: "SHAP explainer to use. Recommended value: gradient" }}
          setHasWarning={noWarning}
        />
        <FlInput
          name="Data split"
          currentValue={settings.dataSplit}
          onInputChange={(v) => set("dataSplit", v.value)}
          settingInfos={{ type: "string", tooltip: "Dataset partition used for SHAP: validation, train or test" }}
          setHasWarning={noWarning}
        />
        <FlInput
          name="Background size"
          currentValue={settings.backgroundSize}
          onInputChange={(v) => set("backgroundSize", Number(v.value))}
          settingInfos={{ type: "int", tooltip: "Number of local samples used as the SHAP background dataset" }}
          setHasWarning={noWarning}
        />
        <FlInput
          name="Explanation size"
          currentValue={settings.explanationSize}
          onInputChange={(v) => set("explanationSize", Number(v.value))}
          settingInfos={{ type: "int", tooltip: "Maximum number of samples explained per client" }}
          setHasWarning={noWarning}
        />
        <FlInput
          name="Minimum samples"
          currentValue={settings.minimumSamples}
          onInputChange={(v) => set("minimumSamples", Number(v.value))}
          settingInfos={{ type: "int", tooltip: "Minimum number of samples required for a client to participate in SHAP" }}
          setHasWarning={noWarning}
        />
      </>
    )}
  </>
)

const ManualThreshold = ({ settings, set }) => (
  <FlInput
    name="threshold"
    settingInfos={{ type: "float", tooltip: "<p>Decision threshold: a probability at or above it is predicted as positive</p>" }}
    currentValue={settings.threshold ?? 0.5}
    onInputChange={(v) => set("threshold", v.value)}
    setHasWarning={noWarning}
  />
)

// The two holdout modes: where the final model is tested and who takes part
const HOLDOUT_MODE_CHOICES = [
  {
    mode: HOLDOUT_MODES.centralized,
    icon: "pi pi-server",
    title: "Centralized: server-side test only",
    text: `The server tests the final model on one holdout file that you pick from DATA/${HOLDOUT_FOLDER}. The clients do not take part: nothing is sent to them.`
  },
  {
    mode: HOLDOUT_MODES.federated,
    icon: "pi pi-users",
    title: "Federated: client-side test, with the clients",
    text: "Each client tests the final model on its own holdout file (chosen on its Client node). The patient data stays on the clients: only aggregate results are sent to the server. Clients without a holdout file are reported as missing."
  }
]

/**
 * One holdout mode: a radio button with the mode name and its details behind the (i) button.
 * Without onSelect (real world, a single possible mode) it is shown as a fixed label, without the radio button.
 */
// colors of the chosen holdout mode
const SELECTED_MODE = { color: "#198754", background: "#e8f5ee" }

const HoldoutModeCard = ({ choice, selected, onSelect }) => {
  const [showInfo, setShowInfo] = useState(false)
  const color = SELECTED_MODE.color
  const inputId = `pt-holdout-mode-${choice.mode}`
  const Wrapper = onSelect ? "label" : "div"
  return (
    <Wrapper
      htmlFor={onSelect ? inputId : undefined}
      className="rounded d-flex align-items-start mb-0"
      style={{
        gap: 8,
        padding: "6px 8px",
        cursor: onSelect ? "pointer" : "default",
        border: `${selected ? 2 : 1}px solid ${selected ? color : "#dee2e6"}`,
        background: selected ? SELECTED_MODE.background : "#fff"
      }}
    >
      {onSelect && (
        <input
          className="form-check-input mt-1 flex-shrink-0"
          type="radio"
          name="pt-holdout-mode"
          id={inputId}
          checked={selected}
          onChange={onSelect}
          style={selected ? { backgroundColor: color, borderColor: color } : undefined}
        />
      )}
      <i className={choice.icon} style={{ color: selected ? color : "#6c757d", marginTop: 4 }} />
      <div style={{ minWidth: 0 }}>
        <div className="small fw-semibold d-flex align-items-center" style={{ color: selected ? color : undefined, marginTop: 1 }}>
          {choice.title}
          <InfoButton label={choice.title} open={showInfo} onClick={() => setShowInfo(!showInfo)} color={color} />
        </div>
        {showInfo && <div className="small text-muted">{choice.text}</div>}
      </div>
    </Wrapper>
  )
}

const OptimizedThresholdNote = () => <Message severity="info" className="w-100 my-1" text="The holdout test uses the optimized threshold (Threshold optimization is on)." />

/**
 * Holdout test of a simulation: one holdout file (centralized) or the holdout file of each Client node (federated)
 */
const SimulationHoldoutSettings = ({ settings, set, thresholdOptimized }) => {
  const { globalData } = useContext(DataContext)
  const federated = settings.mode === HOLDOUT_MODES.federated

  // create DATA/holdout if missing, so the folder to put the holdout files in exists
  useEffect(() => {
    const root = globalData?.["ROOT"]?.path
    if (!root) return
    const folder = Path.join(root, "DATA", HOLDOUT_FOLDER)
    if (!fs.existsSync(folder)) {
      fs.promises
        .mkdir(folder, { recursive: true })
        .then(() => MEDDataObject.updateWorkspaceDataObject())
        .catch((error) => console.error("Could not create the holdout folder:", error))
    }
  }, [globalData?.["ROOT"]?.path])

  return (
    <>
      <div className="small fw-semibold mb-1">
        Where is the model tested? <span className="fw-normal text-muted">Choose one:</span>
      </div>
      <div className="d-flex flex-column mb-2" style={{ gap: 6 }} role="radiogroup" aria-label="Where is the model tested? Choose one">
        {HOLDOUT_MODE_CHOICES.map((choice) => (
          <HoldoutModeCard key={choice.mode} choice={choice} selected={settings.mode === choice.mode} onSelect={() => set("mode", choice.mode)} />
        ))}
      </div>
      {!federated && (
        <FlInput
          name="file"
          settingInfos={{
            type: "data-input",
            rootDir: HOLDOUT_FOLDER,
            tooltip: `<p>Holdout dataset (csv in DATA/${HOLDOUT_FOLDER}). It must have the training columns and the same binary target. Do not normalize it: the training normalization is applied automatically.</p>`
          }}
          currentValue={settings.file?.id || ""}
          onInputChange={(v) => set("file", v.value)}
          setHasWarning={noWarning}
          acceptedExtensions={["csv"]}
        />
      )}
      {thresholdOptimized ? <OptimizedThresholdNote /> : <ManualThreshold settings={settings} set={set} />}
      {federated && (
        <>
          <FlInput
            name="minimumSamples"
            settingInfos={{ type: "int", tooltip: "<p>Clients with fewer usable holdout rows do not send results (privacy safeguard)</p>" }}
            currentValue={settings.minimumSamples ?? 10}
            onInputChange={(v) => set("minimumSamples", v.value)}
            setHasWarning={noWarning}
          />
          <Switch id="pt-holdout-clients" label="Include client results" checked={settings.includeClientResults ?? true} onChange={(v) => set("includeClientResults", v)} />
        </>
      )}
      {!federated && !settings.file?.path && <Message severity="info" className="w-100 mt-1" text={`Put your holdout csv files in DATA/${HOLDOUT_FOLDER} to select them here.`} />}
    </>
  )
}

/**
 * Federated holdout test of the real world: each client tests the final global model on its own holdout file
 */
const RealWorldHoldoutSettings = ({ settings, set, thresholdOptimized }) => (
  <>
    <div className="mb-2">
      <HoldoutModeCard choice={HOLDOUT_MODE_CHOICES[1]} selected />
    </div>
    <FlInput
      name="holdoutFileName"
      settingInfos={{
        type: "string",
        tooltip:
          "<p>Name of the holdout csv on each client, in the client data folder (next to dataset.csv). It must have the training columns and the binary 0/1 target, and must not contain training patients. Clients without this file are reported as missing.</p>"
      }}
      currentValue={settings.holdoutFileName ?? ""}
      onInputChange={(v) => set("holdoutFileName", v.value)}
      setHasWarning={noWarning}
    />
    {thresholdOptimized ? <OptimizedThresholdNote /> : <ManualThreshold settings={settings} set={set} />}
    <FlInput
      name="minimumSamples"
      settingInfos={{ type: "int", tooltip: "<p>Clients with fewer usable holdout rows do not send results (privacy safeguard)</p>" }}
      currentValue={settings.minimumSamples ?? 10}
      onInputChange={(v) => set("minimumSamples", v.value)}
      setHasWarning={noWarning}
    />
    <Switch id="pt-rw-holdout-clients" label="Include client results" checked={settings.includeClientResults ?? true} onChange={(v) => set("includeClientResults", v)} />
  </>
)

const ThresholdSettings = ({ settings, set }) => (
  <>
    <FlInput
      name="thresholdCriterion"
      settingInfos={{
        type: "list",
        tooltip:
          "<p>Youden's J: best balance of sensitivity and specificity. Target sensitivity: the highest threshold reaching the target sensitivity (the best specificity under that constraint).</p>",
        choices: [{ name: THRESHOLD_CRITERIA.youden }, { name: THRESHOLD_CRITERIA.targetSensitivity }]
      }}
      currentValue={settings.thresholdCriterion}
      onInputChange={(v) => set("thresholdCriterion", v.value)}
      setHasWarning={noWarning}
    />
    {settings.thresholdCriterion === THRESHOLD_CRITERIA.targetSensitivity && (
      <FlInput
        name="targetSensitivity"
        settingInfos={{ type: "float", tooltip: "<p>Minimal sensitivity on the learning set (between 0 and 1)</p>" }}
        currentValue={settings.targetSensitivity ?? 0.9}
        onInputChange={(v) => set("targetSensitivity", v.value)}
        setHasWarning={noWarning}
      />
    )}
  </>
)

/**
 * "Post-training options" button of the scene (top right) and its dropdown panel.
 * The options apply to every configuration of the scene and are saved with it.
 * @param {Object} value the post-training options (see postTraining.js)
 * @param {Function} onChange called with the new options
 * @param {boolean} realWorld real-world scene
 */
export default function PostTrainingPanel({ value, onChange, realWorld = false }) {
  const [open, setOpen] = useState(false)
  const options = normalizePostTraining(value, realWorld)
  const errors = validatePostTraining(options, realWorld)
  const enabledCount = countEnabled(options)
  const data = stepData(options, realWorld)

  const update = (key, changes) => onChange({ ...options, [key]: { ...options[key], ...changes } })
  const toggle = (key) => (enabled) => update(key, { enabled })
  const setter = (key) => (name, settingValue) => update(key, { settings: { ...options[key].settings, [name]: settingValue } })

  return (
    <div style={{ position: "relative" }}>
      <Button
        icon="pi pi-sliders-h"
        label="Post-training options"
        rounded
        outlined={enabledCount === 0}
        severity={errors.length ? "warning" : "secondary"}
        badge={errors.length ? "!" : enabledCount ? String(enabledCount) : undefined}
        badgeClassName={errors.length ? "p-badge-danger" : "p-badge-info"}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      />
      {open && (
        <div
          className="bg-white border rounded shadow p-3"
          style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", width: 420, maxHeight: "75vh", overflowY: "auto", zIndex: 2000, textAlign: "left" }}
        >
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <div className="fw-bold">Post-training options</div>
              <div className="text-muted small">Run after training, in this order, for every configuration of the scene</div>
            </div>
            <Button icon="pi pi-times" rounded text severity="secondary" aria-label="Close" onClick={() => setOpen(false)} />
          </div>

          <StepSection
            id="pt-shap"
            step={1}
            title="Federated SHAP"
            data={data.shap}
            info="Explains the final model with SHAP values: how much each feature weighs in its predictions. The values are computed on the clients, on the data split set in the advanced configuration, and only the results are sent to the server."
            enabled={options.shap.enabled}
            onToggle={toggle("shap")}
          >
            <ShapSettings settings={options.shap.settings} set={setter("shap")} />
          </StepSection>

          <StepSection
            id="pt-threshold"
            step={2}
            title="Threshold optimization"
            data={data.threshold}
            info={
              realWorld
                ? "Chooses the decision threshold of the final model on the clients' whole learning set (train + validation + test splits, never the holdout). The holdout test uses it when it is on. Requires the latest MEDfl on the clients and the server."
                : "Chooses the decision threshold of the final model on the training clients' whole learning set (train + validation + test splits, never the holdout) and stores it in the saved model. The holdout test uses it when it is on."
            }
            enabled={options.threshold.enabled}
            onToggle={toggle("threshold")}
            footer={options.threshold.enabled && options.holdout.enabled && <ThresholdToHoldoutLink />}
          >
            <ThresholdSettings settings={options.threshold.settings} set={setter("threshold")} />
          </StepSection>

          <StepSection
            id="pt-holdout"
            step={3}
            title="Holdout test"
            data={data.holdout}
            info={
              realWorld
                ? "Tests the final model on holdout data, never used for training. Binary classification only. Each client tests it on its holdout file: only aggregate numbers leave the clients."
                : "Tests the final model on holdout data, never used for training. Binary classification only. Choose below whether the test runs on the server (centralized) or on the clients (federated)."
            }
            enabled={options.holdout.enabled}
            onToggle={toggle("holdout")}
          >
            {realWorld ? (
              <RealWorldHoldoutSettings settings={options.holdout.settings} set={setter("holdout")} thresholdOptimized={options.threshold.enabled} />
            ) : (
              <SimulationHoldoutSettings settings={options.holdout.settings} set={setter("holdout")} thresholdOptimized={options.threshold.enabled} />
            )}
          </StepSection>

          <StepSection
            id="pt-save-model"
            step={4}
            title="Save the final model"
            data={data.saveModel}
            info={
              realWorld
                ? `Saves the final global model of each configuration (last round) with a metadata.json (features, target, threshold) in a folder of EXPERIMENTS/FL/Models/${REAL_WORLD_MODELS_FOLDER}.`
                : "Saves the final model of each configuration (.medflmodel in EXPERIMENTS/FL/Models), with its threshold, to test it again later."
            }
            enabled={options.saveModel.enabled}
            onToggle={toggle("saveModel")}
            isLast
          >
            <FlInput
              name="modelName"
              settingInfos={{
                type: "string",
                tooltip: "<p>Name of the saved model. Leave empty for an automatic name (scene, configuration, date)</p>"
              }}
              currentValue={options.saveModel.settings.modelName || ""}
              onInputChange={(v) => setter("saveModel")("modelName", v.value)}
              setHasWarning={noWarning}
            />
          </StepSection>

          {errors.map((error) => (
            <Message key={error} severity="error" className="w-100 mt-1 justify-content-start" text={error} />
          ))}
        </div>
      )}
    </div>
  )
}
