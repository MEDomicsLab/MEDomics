import React, { useContext, useEffect, useState } from "react"
import Node from "../../flow/node"
import FlInput from "../flInput"
import { FlowFunctionsContext } from "../../flow/context/flowFunctionsContext"
import ClientInfos from "../rw/ClientInfos"

// default differential privacy settings (the user can change them on the node)
export const DP_DEFAULTS = {
  epsilon: 5,
  delta: 1e-5,
  maxGradNorm: 1
}

// what each differential privacy setting does, shown under its input
const DP_HELP = {
  epsilon:
    "Privacy budget of the whole training (all rounds). Lower ε = stronger privacy but more noise and lower accuracy. 1–3: strong, 5–8: moderate, 10 or more: weak.",
  delta: "Probability that the ε guarantee does not hold. Keep it well below 1 / (training rows of a client), e.g. 1e-5. A smaller δ adds a little more noise.",
  maxGradNorm:
    "Each patient's gradient is clipped to this size before the noise is added. Smaller = each patient weighs less but the model learns more slowly. Larger = more noise for the same ε. 0.5–2 is typical."
}

const Help = ({ children }) => <div className="text-muted small mb-2 px-1" style={{ lineHeight: 1.3, whiteSpace: "normal" }}>{children}</div>

/**
 * Fills the missing differential privacy settings with the defaults
 * @returns {boolean} true if a setting was added
 */
const fillDpDefaults = (settings) => {
  let changed = false
  Object.entries(DP_DEFAULTS).forEach(([key, value]) => {
    if (settings[key] === undefined || settings[key] === null || Number.isNaN(settings[key])) {
      settings[key] = value
      changed = true
    }
  })
  return changed
}

export default function FlServerNode({ id, data }) {
  // context
  const { updateNode } = useContext(FlowFunctionsContext)

  // scenes saved with DP activated but without these settings get the defaults before the inputs are shown
  const [filledOnLoad] = useState(() => data.internal.settings.diffPrivacy == "Activate" && fillDpDefaults(data.internal.settings))
  useEffect(() => {
    if (filledOnLoad) updateNode({ id: id, updatedData: data.internal })
  }, [])

  const onChangeInput = (nodeType, name) => {
    data.internal.settings[name] = nodeType.value
    // when DP is activated, the inputs show the defaults
    if (name == "diffPrivacy" && nodeType.value == "Activate") fillDpDefaults(data.internal.settings)

    // Update the node
    updateNode({
      id: id,
      updatedData: data.internal
    })
  }
  return (
    <>
      {/* build on top of the Node component */}
      <Node
        key={id}
        id={id}
        data={data}
        setupParam={data.setupParam}
        // the body of the node is a form select (particular to this node)
        nodeBody={<></>}
        // default settings are the default settings of the node, so mandatory settings
        defaultSettings={
          !data.device ? (
            <>
              <FlInput
                name="Server rounds"
                settingInfos={{
                  type: "int",
                  tooltip: "Specify the number of federated rounds"
                }}
                currentValue={data.internal.settings.nRounds}
                onInputChange={(value) => {
                  onChangeInput(value, "nRounds")
                }}
                setHasWarning={() => {}}
              />
              <FlInput
                name="Differential privacy"
                settingInfos={{
                  type: "list",
                  tooltip: "Adds noise to the clients' training (neural network models only) so that the model reveals little about any single patient",
                  choices: [{ name: "Activate" }, { name: "Deactivate" }]
                }}
                currentValue={data.internal.settings.diffPrivacy}
                onInputChange={(value) => {
                  onChangeInput(value, "diffPrivacy")
                }}
                setHasWarning={() => {}}
              />
              {data.internal.settings.diffPrivacy == "Activate" ? (
                <>
                  <Help>
                    Applies to neural network models only (XGBoost is trained without it). The noise is computed from ε, δ, the number of rounds and the batch size: more rounds or
                    smaller batches mean more noise at each step.
                  </Help>
                  <FlInput
                    name="Epsilon ε"
                    settingInfos={{
                      type: "float",
                      tooltip: DP_HELP.epsilon
                    }}
                    currentValue={data.internal.settings.epsilon}
                    onInputChange={(value) => {
                      onChangeInput(value, "epsilon")
                    }}
                    setHasWarning={() => {}}
                  />
                  <Help>{DP_HELP.epsilon}</Help>
                  <FlInput
                    name="Delta δ"
                    settingInfos={{
                      type: "float",
                      tooltip: DP_HELP.delta
                    }}
                    currentValue={data.internal.settings.delta}
                    onInputChange={(value) => {
                      onChangeInput(value, "delta")
                    }}
                    setHasWarning={() => {}}
                  />
                  <Help>{DP_HELP.delta}</Help>
                  <FlInput
                    name="Max grad norm"
                    settingInfos={{
                      type: "float",
                      tooltip: DP_HELP.maxGradNorm
                    }}
                    currentValue={data.internal.settings.maxGradNorm}
                    onInputChange={(value) => {
                      onChangeInput(value, "maxGradNorm")
                    }}
                    setHasWarning={() => {}}
                  />
                  <Help>{DP_HELP.maxGradNorm}</Help>
                </>
              ) : null}
            </>
          ) : (
            <>
              <ClientInfos device={data.device} onClose={() => {}} />
            </>
          )
        }
        // node specific is the body of the node, so optional settings
        nodeSpecific={<></>}
      />
    </>
  )
}
