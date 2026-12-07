import React, { useState, useEffect, useContext, useRef, use } from "react"
import { Card } from "primereact/card"
import { toast } from "react-toastify" // https://www.npmjs.com/package/react-toastify
import EditableLabel from "react-simple-editlabel"
import Handlers from "./handlers"
import { FlowInfosContext } from "./context/flowInfosContext"
import { FlowFunctionsContext } from "./context/flowFunctionsContext"
import { FlowResultsContext } from "./context/flowResultsContext"
import * as Icon from "react-bootstrap-icons"
import NodeWrapperResults from "./nodeWrapperResults"
import { OverlayPanel } from "primereact/overlaypanel"
import { Stack } from "react-bootstrap"
import { IoClose, IoDuplicateOutline } from "react-icons/io5"
import { BsPlay } from "react-icons/bs"
import { Tooltip } from "primereact/tooltip"
import { AiOutlineInfoCircle } from "react-icons/ai"
import { defaultValueFromType } from "../../utilities/learning/inputTypesUtils"
import { deepCopy } from "../../utilities/staticFunctions"
import { Tag } from "primereact/tag"
import { shell } from "electron"
import { FaWindows, FaLinux, FaApple } from "react-icons/fa"

// keep this import for the code editor (to be implemented)
// import dynamic from "next/dynamic"
// const CodeEditor = dynamic(() => import("./codeEditor"), {
//   ssr: false
// })

/**
 *
 * @param {string} id used to identify the node
 * @param {object} data contains the data of the node.
 * @param {JSX.Element} nodeSpecific jsx element to display specific settings of the node inside the offcanvas
 * @param {JSX.Element} nodeBody jsx element to display the body of the node
 * @param {JSX.Element} defaultSettings jsx element to display default settings of the node inside the offcanvas
 *
 * @returns {JSX.Element} A node
 *
 * @description
 * This component is used to display a node.
 *
 * Note: all JSX.Element props are not mandatory
 * Note: see Powerpoint for additionnal
 */
const NodeObject = ({ id, data, nodeSpecific, nodeBody, defaultSettings, onClickCustom, isGroupNode }) => {
  const [nodeName, setNodeName] = useState(data.internal.name) // used to store the name of the node
  const { flowInfos, canRun } = useContext(FlowInfosContext) // used to get the flow infos
  const { showResultsPane } = useContext(FlowResultsContext) // used to get the flow results
  const { updateNode, onDeleteNode, runNode, onDuplicateNode } = useContext(FlowFunctionsContext) // used to get the function to update the node
  const [nodeStatus, setNodeStatus] = useState("") // used to store the status of the node
  const op = useRef(null)

  // update warnings when the node is loaded
  useEffect(() => {
    updateHasWarning(data)
  }, [])

  useEffect(() => {
    // MEDfl network view: a connected site is online; a machine is online when Tailscale says so
    if (data.device && data.networkRole) {
      const online = data.networkRole === "site" || (typeof data.device.online === "boolean" ? data.device.online : Date.now() - new Date(data.device.lastSeen).getTime() < 5 * 60 * 1000)
      setNodeStatus(online ? "Online" : "Offline")
      return
    }
    // if the node has run, we update the status of the node
    if (data.device) {
      const lastSeen = new Date(data.device.lastSeen)
      const online = Date.now() - lastSeen.getTime() < 60 * 1000
      if (online) {
        setNodeStatus("Online")
      } else {
        setNodeStatus("Offline")
      }
    } else {
      setNodeStatus("")
    }
  }, [data.device?.lastSeen, data.device?.online, data.networkRole])

  // MEDfl network view colors (card background, status dot)
  const networkColors = () => {
    if (data.networkRole === "machine") return nodeStatus === "Online" ? ["#f1f3f5", "#adb5bd"] : ["#F0808030", "#FF0000"]
    if (nodeStatus === "Online") return ["#C1E1C1", "#4CBB17"]
    return ["#F0808050", "#FF0000"]
  }
  const networkLabel = { server: "Central Server", site: "Site", machine: "Machine without a MEDfl site" }[data.networkRole]

  /**
   * @description
   * This function is used to update the internal data of the node.
   * It is called when the user changes the name of the node.
   * It calls the parent function wich is defined in the workflow component
   */
  useEffect(() => {
    console.log("Node name updated to: ", data)
    data.internal.name = nodeName
    updateNode({
      id: id,
      updatedData: data.internal
    })
  }, [nodeName])

  /**
   *
   * @param {*} value new value of the node name
   * @description
   * This function is called when the user changes the name of the node (focus out of the input).
   * It checks if the name is over 15 characters and if it is, it displays a warning message.
   * It then updates the name of the node by calling setNodeName wich will call the corresponding useEffect above.
   */
  const newNameHasBeenWritten = (value) => {
    let newName = value
    if (value.length > 15) {
      newName = value.substring(0, 15)
      toast.warn("Node name cannot be over 15 characters. Only the first 15 characters will be saved.", {
        position: "bottom-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
        progress: undefined,
        theme: "light",
        toastId: "customId"
      })
    }
    setNodeName(newName)
  }

  const duplidateNode = (id) => {
    onDuplicateNode(id)
  }

  return (
    <>
      <div className="node">
        {data.device ? (
          <div
            style={{
              position: "absolute",
              display: "inline-block",
              marginRight: "0.5rem",
              marginTop: "0.2rem",
              top: "-25px"
            }}
          >
            <img src={`/icon/${flowInfos.type}/` + `${data.internal.img.replaceAll(" ", "_")}`} alt={data.internal.img} style={{ width: "15px", marginRight: "5px" }} />
            {networkLabel || (data.internal.type === "flrwServerNode" ? "Central Server" : "Client")}
          </div>
        ) : (
          <div className="d-flex justify-content-between"></div>
        )}
        {data.internal.hasWarning.state && (
          <>
            <Tag className="node-warning-tag" icon="pi pi-exclamation-triangle" severity="warning" value="" rounded data-pr-position="left" data-pr-showdelay={200} />
            <Tooltip target=".node-warning-tag">
              <span>{data.internal.hasWarning.tooltip}</span>
            </Tooltip>
          </>
        )}
        {/* here are the handlers (connection points)*/}
        <Handlers id={id} setupParam={data.setupParam} tooltipBy={data.tooltipBy} />

        {/* here is the node (the Card element)*/}
        <Card
          key={id}
          id={id}
          pt={{
            body: { className: `${nodeBody ? "padding-0_2rem-important" : "padding-0-important"} ` }
          }}
          onClick={(e) => (data.internal.isLocked ? null : onClickCustom ? onClickCustom(e) : op.current.toggle(e))}
          // if the node has run and the results pane is displayed, the node is displayed normally
          // if the node has not run and the results pane is displayed, the node is displayed with a notRun class (see .css file)
          className={`text-left ${data.internal.hasRun && showResultsPane ? "" : showResultsPane ? "notRun" : ""} ${data.className || ""}`}
          style={{
            backgroundColor: data.networkRole
              ? networkColors()[0]
              : nodeStatus == "Online" && data.isOnWs
              ? "#C1E1C1"
              : nodeStatus == "Offline"
              ? "#F0808050"
              : nodeStatus == "Online" && !data.isOnWs
              ? "#f0cc8050"
              : ""
          }}
          header={
            <>
              {data.device && (
                <span
                  style={{
                    backgroundColor: data.networkRole ? networkColors()[1] : nodeStatus == "Online" && data.isOnWs ? "#4CBB17" : nodeStatus == "Offline" ? "#FF0000" : "#ff9900ff",
                    width: "0.5rem",
                    height: "0.5rem",
                    borderRadius: "50%",
                    display: "inline-block",
                    marginRight: "0.5rem",
                    marginTop: "0.2rem"
                  }}
                ></span>
              )}
              <div className="align-center">
                {!data.device ? (
                  <img src={`/icon/${flowInfos.type}/` + `${data.internal.img.replaceAll(" ", "_")}`} alt={data.internal.img} className="icon-nodes" />
                ) : data.device.os === "windows" ? (
                  <FaWindows className="me-2" />
                ) : data.device.os === "linux" ? (
                  <FaLinux className="me-2" />
                ) : (
                  <FaApple className="me-2" />
                )}{" "}
                {data.internal.name}
              </div>

              <div className="btn-node-div">
                <div className="d-flex ">
                  {/* here are the buttons to duplicate and run the node*/}
                  <IoDuplicateOutline
                    className="btn-duplicate-node"
                    onClick={(e) => {
                      e.stopPropagation()
                      duplidateNode(id)
                    }}
                  />
                  {/* here are the buttons to delete and run the node*/}
                  <IoClose
                    className="btn-close-node"
                    onClick={(e) => {
                      if (!showResultsPane) {
                        e.stopPropagation()
                        onDeleteNode(id)
                      }
                    }}
                    disabled={showResultsPane}
                  />
                </div>

                {/* if the node is a run node (by checking setupParam classes), a button to run the node is displayed*/}
                {data.setupParam.classes.split(" ").includes("run") && (
                  <>
                    <BsPlay
                      className="btn-run-node"
                      onClick={(e) => {
                        if (canRun && !showResultsPane) {
                          e.stopPropagation()
                          runNode(id)
                        }
                      }}
                      disabled={showResultsPane || !canRun}
                    />
                  </>
                )}
              </div>
            </>
          }
        >
          {/* body of the node*/}
          {nodeBody && <>{nodeBody}</>}
        </Card>
      </div>
      {!isGroupNode && (
        <>
          {/* here is an overlay panel that is displayed when the user clicks on the node name. It contains the settings of the node*/}
          <OverlayPanel className="options-overlayPanel" ref={op} onMouseLeave={(e) => op.current.hide(e)}>
            <Stack direction="vertical" gap={1}>
              <div className="header">
                <div className="editable-node-name">
                  <Icon.Pencil width="18px" height="18px" />
                  <EditableLabel
                    text={data.internal.name}
                    labelClassName="node-editableLabel"
                    inputClassName="node-editableLabel"
                    inputWidth="20ch"
                    inputHeight="1.5rem"
                    labelFontWeight="bold"
                    inputFontWeight="bold"
                    onFocusOut={(value) => {
                      newNameHasBeenWritten(value)
                    }}
                  />
                </div>
                <AiOutlineInfoCircle
                  className="btn-info-node"
                  onClick={() => {
                    shell.openExternal("http://google.com")
                  }}
                />
              </div>
              <hr className="solid" />
              {/* here are the default settings of the node. if nothing is specified, nothing is displayed*/}
              {defaultSettings}
              {/* here are the node specific settings. if nothing is specified, nothing is displayed*/}
              {nodeSpecific}
              {/* note : quand on va implémenter codeeditor */}
              {/* <CodeEditor data={data} /> */}
            </Stack>
          </OverlayPanel>
        </>
      )}
    </>
  )
}

/**
 *
 * @param {Object} props all the props of the Node component
 * @returns {JSX.Element} A node
 *
 * @description
 * This component is used to display a node.
 * It is a wrapper of the NodeObject for implementation of results related features.
 */
const Node = (props) => {
  return (
    <>
      <NodeWrapperResults {...props}>
        <NodeObject {...props} />
      </NodeWrapperResults>
    </>
  )
}

export default Node

/**
 *
 * @param {Object} data data of a node
 * @description
 * This function is used to update the hasWarning state of a node.
 * It is called only at the creation of the node.
 */
export const updateHasWarning = (data) => {
  data.internal.hasWarning = { state: false }
  if ("default" in data.setupParam.possibleSettings) {
    Object.entries(data.setupParam.possibleSettings.default).map(([settingName, setting]) => {
      if (settingName in data.internal.settings) {
        let value = deepCopy(data.internal.settings[settingName])
        let defaultVal = deepCopy(defaultValueFromType[setting.type])
        if (typeof data.internal.settings[settingName] === "object") {
          value = JSON.stringify(data.internal.settings[settingName])
          defaultVal = JSON.stringify(defaultValueFromType[setting.type])
        }
        if (value == defaultVal) {
          data.internal.hasWarning = { state: true, tooltip: <p>Please fill all the mandatory fields</p> }
        }
      } else {
        data.internal.hasWarning = { state: true, tooltip: <p>Please fill all the mandatory fields</p> }
      }
    })
  }
}
