import React, { useMemo, useState } from "react"
import { Button } from "primereact/button"
import { InputSwitch } from "primereact/inputswitch"

/**
 * Shows the configuration that produced the selected results and, when several configurations ran,
 * what makes each one different from the others.
 *
 * configs[i] is the configuration of results data[i] (the pipeline returns one result per configuration, in order).
 */

// readable names of the configuration sections
const SECTION_LABELS = {
  masterDatasetNode: "Dataset",
  Network: "Network",
  flModelNode: "Model",
  flStrategyNode: "Strategy",
  flOptimizeNode: "Optimization",
  flModelSaving: "Model saving",
  flHoldoutNode: "Holdout test",
  flRwHoldoutNode: "Federated holdout",
  flThresholdNode: "Threshold",
  flShapNode: "SHAP",
  mlStrategyNode: "Data & split",
  flrwNetworkNode: "Network",
  flRunServerNode: "Server"
}

// internal keys that do not help to understand a configuration
const HIDDEN_KEYS = new Set(["id", "path", "setupParam"])

const SEPARATOR = " › "

const DIFF_COLOR = "#b45309"
const DIFF_BACKGROUND = "#fff7e6"
const ACTIVE_BACKGROUND = "#eef2ff"

const sectionLabel = (key) => SECTION_LABELS[key] || humanize(key)

// keys whose automatic name is unclear
const KEY_LABELS = { modelType: "Model backend", nRounds: "Rounds", activateDP: "Differential privacy", activateTl: "Transfer learning", clientRessources: "Client resources" }

// "validationFraction" / "xgb_max_depth" -> "Validation fraction" / "Max depth"
const humanize = (key) => {
  if (KEY_LABELS[key]) return KEY_LABELS[key]
  const words = String(key)
    .replace(/^xgb_/, "")
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// a file reference ({ id, name, path }) is shown by its name
const isFileReference = (value) => value && typeof value === "object" && !Array.isArray(value) && "name" in value && ("path" in value || "id" in value)

const formatValue = (value) => {
  if (value === null || value === undefined || value === "") return "—"
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (value === "true" || value === "True") return "Yes"
  if (value === "false" || value === "False") return "No"
  if (Array.isArray(value)) return value.length ? value.map(formatValue).join(", ") : "—"
  return String(value).trim() || "—"
}

/**
 * Flattens one configuration into rows { key, section, label, value }.
 * Nested settings get a path label (e.g. "Clients › Client1 › Dataset").
 */
const flattenConfig = (config) => {
  const rows = []
  // path: readable labels; keys: raw keys (unique, used to compare the configurations)
  const visit = (section, path, keys, value) => {
    if (isFileReference(value)) value = value.name
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.entries(value).forEach(([key, child]) => {
        if (!HIDDEN_KEYS.has(key)) visit(section, [...path, humanize(key)], [...keys, key], child)
      })
      return
    }
    // list of named objects (the clients of a network): one group per element
    if (Array.isArray(value) && value.some((item) => item && typeof item === "object")) {
      value.forEach((item, index) => {
        const itemName = item && typeof item === "object" && item.name ? item.name : `#${index + 1}`
        visit(section, [...path, itemName], [...keys, itemName], item && typeof item === "object" ? omitName(item) : item)
      })
      return
    }
    rows.push({ key: [section, ...keys].join("\u0000"), section, label: path.join(SEPARATOR), value: formatValue(value) })
  }
  Object.entries(config || {}).forEach(([section, value]) => {
    if (HIDDEN_KEYS.has(section)) return
    // a section is always detailed, even when it has a name and a path like a file (the dataset section)
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.entries(value).forEach(([key, child]) => {
        if (!HIDDEN_KEYS.has(key)) visit(section, [humanize(key)], [key], child)
      })
    } else {
      visit(section, [humanize(section)], [section], value)
    }
  })
  return rows
}

const omitName = (item) => Object.fromEntries(Object.entries(item).filter(([key]) => key !== "name"))

/**
 * Compares the configurations.
 * @returns rowsByConfig (flattened rows of each config), differences (the parameters that are not the same in
 * every config, with the value of each config and whether it differs from the most common value)
 */
const compareConfigs = (configs) => {
  const rowsByConfig = configs.map(flattenConfig)
  const valuesByConfig = rowsByConfig.map((rows) => Object.fromEntries(rows.map((row) => [row.key, row.value])))

  // every parameter, in the order it first appears
  const parameters = new Map()
  rowsByConfig.forEach((rows) => rows.forEach((row) => !parameters.has(row.key) && parameters.set(row.key, row)))

  const differences = []
  if (configs.length > 1) {
    parameters.forEach((row, key) => {
      const values = valuesByConfig.map((values) => values[key] ?? "—")
      const counts = values.reduce((acc, value) => acc.set(value, (acc.get(value) || 0) + 1), new Map())
      if (counts.size < 2) return
      const highest = Math.max(...counts.values())
      // with a tie (e.g. two configs), every value is a difference
      const common = [...counts.entries()].filter(([, count]) => count === highest).map(([value]) => value)
      const mostCommon = common.length === 1 ? common[0] : null
      differences.push({ key, section: row.section, label: row.label, values, isUnusual: values.map((value) => value !== mostCommon) })
    })
  }
  return { rowsByConfig, differences, differentKeys: new Set(differences.map((difference) => difference.key)) }
}

const SUMMARY_LIMIT = 6

/**
 * @param {Array} configs the configurations of the run (configs[i] produced data[i])
 * @param {number} activeIndex index of the configuration whose results are displayed
 * @param {boolean} defaultOpen whether the details are shown at first
 */
export default function ConfigDetails({ configs, activeIndex = 0, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const [onlyDifferences, setOnlyDifferences] = useState(false)

  const validConfigs = useMemo(() => (Array.isArray(configs) ? configs : []), [configs])
  const { rowsByConfig, differences, differentKeys } = useMemo(() => compareConfigs(validConfigs), [validConfigs])

  if (!validConfigs.length) {
    return <div className="text-muted small mt-2">The configuration of these results was not saved.</div>
  }

  const index = Math.min(Math.max(activeIndex, 0), validConfigs.length - 1)
  const activeRows = rowsByConfig[index] || []
  const activeDifferences = differences.filter((difference) => difference.isUnusual[index])
  const hasSeveral = validConfigs.length > 1

  // rows of the selected config grouped by section
  const sections = activeRows.reduce((acc, row) => {
    if (onlyDifferences && !differentKeys.has(row.key)) return acc
    ;(acc[row.section] = acc[row.section] || []).push(row)
    return acc
  }, {})

  return (
    <div className="mt-2 mb-3">
      {hasSeveral && (
        <div className="small d-flex flex-wrap align-items-center gap-2" style={{ rowGap: 4 }}>
          <span className="fw-semibold">Config {index + 1} {activeDifferences.length ? "differs by:" : "uses the most common settings"}</span>
          {activeDifferences.slice(0, SUMMARY_LIMIT).map((difference) => (
            <span key={difference.key} style={{ background: DIFF_BACKGROUND, color: DIFF_COLOR, border: `1px solid ${DIFF_COLOR}40`, borderRadius: 12, padding: "1px 8px" }}>
              {sectionLabel(difference.section)}
              {SEPARATOR}
              {difference.label} <b>{difference.values[index]}</b>
            </span>
          ))}
          {activeDifferences.length > SUMMARY_LIMIT && <span className="text-muted">+{activeDifferences.length - SUMMARY_LIMIT} more</span>}
        </div>
      )}

      <Button
        icon={open ? "pi pi-angle-up" : "pi pi-angle-down"}
        label={open ? "Hide configuration details" : "Show configuration details"}
        text
        size="small"
        className="px-0 mt-1"
        onClick={() => setOpen(!open)}
      />

      {open && (
        <div className="d-flex flex-column gap-3 mt-1">
          {hasSeveral && (
            <div style={{ border: "1px solid #dee2e6", borderRadius: 6, overflowX: "auto" }}>
              <div className="fw-semibold px-2 py-1" style={{ background: "#f8f9fa", borderBottom: "1px solid #dee2e6" }}>
                Key differences between the configurations
              </div>
              {differences.length ? (
                <table className="table table-sm mb-0 small" style={{ minWidth: 400 }}>
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      {validConfigs.map((_, configIndex) => (
                        <th key={configIndex} style={configIndex === index ? { background: ACTIVE_BACKGROUND } : undefined}>
                          Config {configIndex + 1}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {differences.map((difference) => (
                      <tr key={difference.key}>
                        <td>
                          <span className="text-muted">{sectionLabel(difference.section)}{SEPARATOR}</span>
                          {difference.label}
                        </td>
                        {difference.values.map((value, configIndex) => (
                          <td
                            key={configIndex}
                            style={{
                              background: configIndex === index ? ACTIVE_BACKGROUND : undefined,
                              color: difference.isUnusual[configIndex] ? DIFF_COLOR : undefined,
                              fontWeight: difference.isUnusual[configIndex] ? 600 : undefined
                            }}
                          >
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="small text-muted px-2 py-2">All the configurations use the same parameters.</div>
              )}
            </div>
          )}

          <div style={{ border: "1px solid #dee2e6", borderRadius: 6 }}>
            <div className="d-flex justify-content-between align-items-center px-2 py-1" style={{ background: "#f8f9fa", borderBottom: "1px solid #dee2e6" }}>
              <span className="fw-semibold">Config {index + 1}: all parameters</span>
              {hasSeveral && differences.length > 0 && (
                <label className="small d-flex align-items-center gap-2 mb-0">
                  Only differences
                  <InputSwitch checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.value)} style={{ transform: "scale(0.75)" }} />
                </label>
              )}
            </div>
            <div className="px-2 py-1">
              {Object.entries(sections).map(([section, rows]) => (
                <div key={section} className="mb-2">
                  <div className="fw-semibold small mt-1" style={{ color: "#495057" }}>
                    {sectionLabel(section)}
                  </div>
                  <table className="table table-sm mb-0 small">
                    <tbody>
                      {rows.map((row) => {
                        const differs = differentKeys.has(row.key)
                        return (
                          <tr key={row.key} style={differs ? { background: DIFF_BACKGROUND } : undefined}>
                            <td style={{ width: "55%", background: "transparent" }}>{row.label}</td>
                            <td style={{ background: "transparent", fontWeight: differs ? 600 : undefined, color: differs ? DIFF_COLOR : undefined }}>
                              {row.value}
                              {differs && (
                                <span className="ms-2" style={{ fontSize: 11, fontWeight: 500, border: `1px solid ${DIFF_COLOR}`, borderRadius: 8, padding: "0 6px" }}>
                                  differs
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
