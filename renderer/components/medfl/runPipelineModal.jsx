import { Message } from "primereact/message"
import React, { useEffect, useState } from "react"
import { Button, Modal, Tab, Tabs } from "react-bootstrap"
import { JsonView, allExpanded } from "react-json-view-lite"
import "react-json-view-lite/dist/index.css"
import { buildPostTrainingConfig } from "./postTraining/postTraining"
import { DP_DEFAULTS } from "./nodesTypes/flServerNode"

const RunPipelineModal = ({ show, onHide, configs, nodes, onRun, postTraining }) => {
  const [experimentConfig, setConfig] = useState(null)

  const getConfigInfos = () => {
    console.log("this is the nodes", configs)
    let fullConfig = []
    configs.map((config, index) => {
      fullConfig[index] = {}
      Object.keys(config).map((key) => {
        let nodeId = config[key].id
        let [nodeData, nodeType] = getNodeById(nodeId)

        fullConfig[index][nodeType == "groupNode" ? "Network" : nodeType] = nodeData
      })
      // the Post-training options of the scene apply to every configuration
      Object.assign(fullConfig[index], buildPostTrainingConfig(postTraining, false))
    })

    setConfig(fullConfig)
    console.log(fullConfig)
  }

  useEffect(() => {
    setConfig(null)
  }, [show])

  const getNodeById = (id) => {
    let n
    let nodeType

    nodes.forEach((node) => {
      if (node.id == id) {
        switch (node.type) {
          case "masterDatasetNode":
            n = {
              name: node.data.internal.settings.files?.name,
              path: node.data.internal.settings.files?.path,
              target: node.data.internal.settings.target,
              validationFraction: node.data.internal.settings.validFrac,
              testFraction: node.data.internal.settings.testFrac
            }
            break
          case "groupNode":
            console.log("this is the group node", node)
            n = {
              name: node.data.internal.name,
              clients: []
            }

            console.log("these are the nodes", nodes)
            nodes.forEach((client) => {
              if (client.data.internal.subflowId == node.id) {
                if (client.type == "flClientNode") {
                  n.clients = [
                    ...n.clients,
                    {
                      name: client.data.internal.name,
                      type: client.data.internal.settings.nodeType,
                      dataset: client.data.internal.settings.Node_Dataset,
                      // used by the federated holdout test
                      holdout: client.data.internal.settings.Node_Holdout
                    }
                  ]
                } else {
                  n.server = {
                    name: client.data.internal.name,
                    nRounds: client.data.internal.settings.nRounds,
                    activateDP: client.data.internal.settings.diffPrivacy
                  }
                  if (client.data.internal.settings.diffPrivacy == "Activate") {
                    // privacy budget of the whole training (defaults: see flServerNode)
                    const settings = client.data.internal.settings
                    n.server = {
                      ...n.server,
                      epsilon: settings.epsilon ?? DP_DEFAULTS.epsilon,
                      delta: settings.delta ?? DP_DEFAULTS.delta,
                      maxGradNorm: settings.maxGradNorm ?? DP_DEFAULTS.maxGradNorm
                    }
                  }
                }
              }
            })

            break

          case "flSetupNode":
            n = {
              name: node.data.internal.name,
              description: node.data.internal.settings.description
            }
            break

          case "flDatasetNode":
            n = {
              name: node.data.internal.name,
              validationFraction: node.data.internal.settings.validFrac,
              testFraction: node.data.internal.settings.testFrac
            }
            break
          case "flModelNode":
            if (node.data.internal.settings.activateTl == "false") {
              delete node.data.internal.settings.file
            } else {
              // keep "Hidden size" / "Number of layers": the backend rebuilds the architecture from them
              delete node.data.internal.settings["Model type"]
            }
            n = node.data.internal.settings

            break
          case "flStrategyNode":
            n = node.data.internal.settings
            break
          case "flPipelineNode":
            n = {
              name: node.data.internal.name,
              description: node.data.internal.settings.description
            }
            break
          case "flOptimizeNode":
            n = node.data.internal.settings
            break
          case "flTrainModelNode":
            n = node.data.internal.settings
            break
          case "flSaveModelNode":
            n = node.data.internal.settings
            break
          default:
            n = node.data.internal.settings

            break
        }
        nodeType = node.type
      }
    })

    return [n, nodeType]
  }

  useEffect(() => {
    if (!experimentConfig) getConfigInfos()
  }, [experimentConfig, configs])

  return (
    <div>
      <Modal show={show} onHide={onHide} size="lg" aria-labelledby="contained-modal-title-vcenter" centered className="modal-settings-chooser">
        <Modal.Header closeButton>
          <Modal.Title id="contained-modal-title-vcenter">List of configurations to Run ( {configs.length} configurations ) </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {experimentConfig?.length > 0 ? (
            <Tabs defaultActiveKey="conf0" id="uncontrolled-tab-example" className="mb-3">
              {experimentConfig?.map((config, index) => {
                return (
                  <Tab key={index} eventKey={"conf" + index} title={"Pipeline " + (index + 1)}>
                    {Object.keys(config).map((key) => (
                      <div key={key} style={{ border: "solid 0.5px grey", borderRadius: 5, margin: 5 }}>
                        <div style={{ borderRadius: "5px 5px 0 0", background: "#D7DBFA", padding: 5, fontWeight: 700, fontSize: 17 }}>{key}</div>
                        <JsonView data={config[key]} shouldExpandNode={allExpanded} />
                      </div>
                    ))}
                  </Tab>
                )
              })}
            </Tabs>
          ) : (
            <div className="text-center fs-3">
              <Message severity="info" text="    You have no configurations !! " className="w-100   " />
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          {experimentConfig?.length > 0 && experimentConfig[0]["flOptimizeNode"] ? (
            <Button
              onClick={() => {
                onRun(experimentConfig, "optim")
              }}
            >
              Optimise hyperparameters
            </Button>
          ) : null}
          {experimentConfig?.length > 0 && !experimentConfig[0]["flOptimizeNode"] ? (
            <Button
              onClick={() => {
                onRun(experimentConfig, "run")
              }}
            >
              Run Pipeline
            </Button>
          ) : null}
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default RunPipelineModal
