/* eslint-disable no-prototype-builtins */

import React, { useState, useCallback, useMemo, useEffect, useContext, useRef } from "react"
import { toast } from "react-toastify"
import { useNodesState, useEdgesState, useReactFlow, addEdge } from "reactflow"
import { loadJsonSync, loadJsonPath } from "../../utilities/fileManagementUtils"
import { requestBackend } from "../../utilities/requests"
import BtnDiv from "../flow/btnDiv"
import ProgressBarRequests from "../generalPurpose/progressBarRequests"
import { PageInfosContext } from "../mainPages/moduleBasics/pageInfosContext"
import { FlowFunctionsContext } from "../flow/context/flowFunctionsContext"
import { FlowResultsContext } from "../flow/context/flowResultsContext"
import { EXPERIMENTS, WorkspaceContext } from "../workspace/workspaceContext"
import { ErrorRequestContext } from "../generalPurpose/errorRequestContext.jsx"
import { createZipFileSync, modifyZipFileSync } from "../../utilities/customZipFile.js"

import { UUID_ROOT, DataContext } from "../workspace/dataContext"
import uuid from "react-native-uuid"

import ManageScriptsModal from "./rw/ManageScriptsModal.jsx"
import { fetchTailnetDevices, findServerDevice, findClientDevices } from "./rw/tailscale"

import Path from "path"

// here are the different types of nodes implemented in the workflow

// here are the parameters of the nodes
import nodesParams from "../../public/setupVariables/allNodesParams"

// here are static functions used in the workflow
import { removeDuplicates, deepCopy, getId } from "../../utilities/staticFunctions"
import { defaultValueFromType } from "../../utilities/learning/inputTypesUtils.js"
import { FlowInfosContext } from "../flow/context/flowInfosContext.jsx"
import StandardNode from "../learning/nodesTypes/standardNode.jsx"
import GroupNode from "../flow/groupNode.jsx"
import NetworkNode from "./nodesTypes/networkNode.jsx"
import FlClientNode from "./nodesTypes/flClientNode.jsx"
import FlServerNode from "./nodesTypes/flServerNode.jsx"
import FlSetupNode from "./nodesTypes/flSetupNode.jsx"
import MasterDatasetNode from "./nodesTypes/masterDatasetNode.jsx"
import FlDatasetNode from "./nodesTypes/flDatasetNode.jsx"
import FlModelNode from "./nodesTypes/flModelNode.jsx"
import FlOptimizeNode from "./nodesTypes/flOptimizeNode.jsx"
import FlStrategyNode from "./nodesTypes/flStrategyNode.jsx"
import FlPipelineNode from "./nodesTypes/flPipelineNode.jsx"
import FlResultsNode from "./nodesTypes/flResultsNode.jsx"
import MlStrategyNode from "./nodesTypes/mlStrategyNode.jsx"
import { Button } from "primereact/button"
import RunPipelineModal from "./runPipelineModal"
import FlConfigModal from "./flConfigModal"
import DBCOnfigFileModal from "./dbCOnfigFileModal.jsx"
import FlWorflowBase from "./flWorkflowBase.jsx"
import OptimResultsModal from "./optimResultsModal"
import FlTrainModelNode from "./nodesTypes/flTrainModel.jsx"
import FlSaveModelNode from "./nodesTypes/flSaveModelNode.jsx"
import { useMEDflContext } from "../workspace/medflContext.jsx"
import FlCompareResults from "./nodesTypes/flCompareResultsNode"
import { ButtonGroup, Modal, ToggleButton } from "react-bootstrap"
import FlInput from "./flInput"
import FlRunServerNode from "./nodesTypes/flRunServerNode.jsx"
import ServerLogosModal from "./rw/SeverLogsModal.jsx"
import FlDatasetrwNode from "./nodesTypes/DatasetrwNode.jsx"
import FlrwServerNode from "./nodesTypes/flrwServerNode.jsx"
import { FaFileCode, FaGlobe } from "react-icons/fa6"
import NewtworkCheckModal from "./rw/NetworkCheckModal.jsx"
import ClientDatasetModal from "./rw/ClientDatasetModal.jsx"
import { MEDDataObject } from "../workspace/NewMedDataObject.js"
import boxNode from "../learning/nodesTypes/boxNode.jsx"
import analysisBoxNode from "../learning/nodesTypes/analysisBoxNode.jsx"
import NewServerLogsModal from "./rw/SeverLogsModal_copy.jsx"
import RwNetworkNode from "./nodesTypes/flrwNetworkNode.jsx"
import MedDataObject from "../workspace/medDataObject.js"
import { overwriteMEDDataObjectContent } from "../mongoDB/mongoDBUtils.js"
import PostTrainingPanel from "./postTraining/PostTrainingPanel.jsx"
import { DEFAULT_HOLDOUT_FILE, defaultPostTraining, migrateScene, validatePostTraining } from "./postTraining/postTraining"
import { isMisplaced, markMisplacedNodes } from "./misplacedNodes"

const staticNodesParams = nodesParams // represents static nodes parameters

// The server and client nodes of a network are generated from the devices: their setup params are not in the nodes params files
const networkNodeSetupParam = (type) => ({
  classes: "flClientNode",
  input: [],
  output: [],
  possibleSettings: {},
  nbInput: type === "flrwServerNode" ? 0 : 1,
  nbOutput: type === "flrwServerNode" ? 1 : 0
})

/**
 *
 * @param {function} setWorkflowType function to change the sidebar type
 * @param {String} workflowType type of the workflow (learning or optimize)
 * @returns {JSX.Element} A workflow
 *
 * @description
 * This component is used to display a workflow (ui, nodes, edges, etc.).
 *
 */
const MedflrwWorkflow = ({ setWorkflowType, workflowType, mode = "fl" }) => {
  // ========== External contexts (read first so they’re available below) ==========
  const { groupNodeId, changeSubFlow, hasNewConnection } = useContext(FlowFunctionsContext)
  const { config, pageId, configPath } = useContext(PageInfosContext) // used to get the page infos such as id and config path
  const { updateFlowResults, isResults } = useContext(FlowResultsContext)
  const { canRun } = useContext(FlowInfosContext)
  const { port } = useContext(WorkspaceContext)
  const { setError } = useContext(ErrorRequestContext)
  const { globalData } = useContext(DataContext)
  const { updateColumnsIntersectionFromNetworkCheck, columnsIntersectionFromNetworkCheck, networkClients } = useMEDflContext()

  // ========== React Flow handles ==========
  const { setViewport } = useReactFlow() // setViewport is used to update the viewport of the workflow
  const { getIntersectingNodes } = useReactFlow() // getIntersectingNodes is used to get the intersecting nodes of a node
  const [reactFlowInstance, setReactFlowInstance] = useState(null) // reactFlowInstance is used to get the reactFlowInstance object important for the reactFlow library

  // ========== Graph state (nodes/edges) ==========
  const [nodes, setNodes, onNodesChange] = useNodesState([]) // nodes array, setNodes is used to update the nodes array, onNodesChange is a callback hook that is executed when the nodes array is changed
  const [edges, setEdges, onEdgesChange] = useEdgesState([]) // edges array, setEdges is used to update the edges array, onEdgesChange is a callback hook that is executed when the edges array is changed

  // ========== Workflow configuration / settings ==========
  const [MLType, setMLType] = useState("classification") // MLType is used to know which machine learning type is selected
  const [treeData, setTreeData] = useState({}) // treeData is used to set the data of the tree menu
  const [flWorkflowSettings, setflWorkflowSettings] = useState({})

  // ========== Layout & intersections ==========
  const [intersections, setIntersections] = useState([]) // intersections is used to store the intersecting nodes related to optimize nodes start and end

  // ========== Execution / progress ==========
  const [isProgressUpdating, setIsProgressUpdating] = useState(false) // progress is used to store the progress of the workflow execution
  const [progress, setProgress] = useState({
    now: 0,
    currentLabel: ""
  })

  // ========== Server / network status ==========
  const [serverRunning, setServerRunning] = useState(false)
  const [isServerRunning, setRunServer] = useState(false)
  const { networkChecked, setNetworkChecked } = useMEDflContext() // networkChecked is used to check if the network is checked
  const [socketAgents, setSocketAgents] = useState([]) // socketAgents is used to store the agents connected to the socket server

  const [isInitialized, setIsInitialized] = useState(true)
  // ========== UI modals / toggles ==========
  const [showScriptConfigs, setShowScriptConfigs] = useState(false) // showScriptConfigs is used to show the script configurations modal
  const [showNetworkCheckModal, setShowNetworkCheckModal] = useState(false) // showNetworkCheckModal is used to show the network check modal
  const [showClientsDatasetModal, setShowClientsDatasetModal] = useState(false) // showClientsDatasetModal is used to show the clients dataset modal
  const [isSaveModal, openSaveModal] = useState(false)

  // SHAP, federated holdout test and threshold optimization, run after training (saved with the scene)
  const [postTraining, setPostTraining] = useState(() => defaultPostTraining(true))
  const [scenName, setSceanName] = useState("")
  const [boxIntersections, setBoxIntersections] = useState({})

  const [datasetConfiguration, setDatasetConfiguration] = useState({})

  const { updateNode } = useContext(FlowFunctionsContext)

  // declare node types using useMemo hook to avoid re-creating component types unnecessarily (it memorizes the output) https://www.w3schools.com/react/react_usememo.asp
  const nodeTypes = useMemo(
    () => ({
      standardNode: StandardNode,
      groupNode: GroupNode,
      masterDatasetNode: MasterDatasetNode,
      networkNode: NetworkNode,
      flClientNode: FlClientNode,
      flServerNode: FlServerNode,
      flSetupNode: FlSetupNode,
      flDatasetNode: FlDatasetNode,
      flModelNode: FlModelNode,
      flOptimizeNode: FlOptimizeNode,
      flStrategyNode: FlStrategyNode,
      flPipelineNode: FlPipelineNode,
      flResultsNode: FlResultsNode,
      flTrainModelNode: FlTrainModelNode,
      flSaveModelNode: FlSaveModelNode,
      flMergeresultsNode: FlCompareResults,
      flRunServerNode: FlRunServerNode,
      DatasetrwNode: FlDatasetrwNode,
      flrwServerNode: FlrwServerNode,
      boxNode: boxNode,
      analysisBoxNode: analysisBoxNode,
      mlStrategyNode: MlStrategyNode,
      flrwNetworkNode: RwNetworkNode
    }),
    []
  )

  // Integrate the node sections
  useEffect(() => {
    const createDefaultBoxes = () => {
      let boxes = []
      let newId = ""
      let initBox = createBoxNode(
        { x: 0, y: 0 },
        {
          nodeType: "boxNode",
          name: "Initialization",
          draggable: false,
          selectable: true,
          image: "",
          size: { width: 500, height: 1000 },
          borderColor: "rgba(173, 230, 150, 0.8)",
          selectedBorderColor: "rgb(255, 187, 0)"
        },
        "box-initialization"
      )
      let netBox = createBoxNode(
        { x: 600, y: 150 },
        {
          nodeType: "boxNode",
          name: "FL Networks",
          draggable: false,
          selectable: true,
          image: "",
          size: { width: 500, height: 700 },
          borderColor: "rgba(205, 212, 253, 0.8)",
          selectedBorderColor: "rgba(0, 102, 255, 1)"
        },
        "box-networks"
      )
      let trainBox = createBoxNode(
        { x: 1200, y: 150 },
        {
          nodeType: "boxNode",
          name: "Training",
          draggable: false,
          selectable: true,
          image: "",
          size: { width: 500, height: 700 },
          borderColor: "rgba(230, 222, 150, 0.8)",
          selectedBorderColor: "rgb(255, 187, 0)"
        },
        "box-training"
      )
      let analysisBox = createBoxNode(
        { x: 1500, y: 350 },
        {
          nodeType: "analysisBoxNode",
          name: "Analysis",
          draggable: false,
          selectable: true,
          image: "",
          size: { width: 500, height: 300 },
          borderColor: "rgba(230, 218, 150, 0.8)",
          selectedBorderColor: "rgba(255, 230, 0, 1)"
        },
        "box-analysis"
      )
      // const newBoxes = [initBox, trainBox, analysisBox]
      // SHAP and the holdout test are Post-training options now (no Explainability / Evaluation boxes)
      const newBoxes = [initBox, trainBox, netBox]
      newBoxes.forEach((box) => {
        const exists = nodes.find((node) => node.name == box.name && (node.type == "boxNode" || node.type == "analysisBoxNode"))
        if (exists && exists.type === "analysisBoxNode" && !exists.data.setupParam) {
          // If the analysis box exists but does not have setupParam, we need to update it
          setNodes((nds) =>
            nds.map((node) => {
              if (node.id === exists.id) {
                node.data.setupParam = {
                  input: ["model"],
                  output: [],
                  classes: "action analyze run endNode",
                  possibleSettings: {
                    plot: "auc",
                    scale: "1"
                  }
                }
              }
              return node
            })
          )
          return
        }
        if (exists) return
        newId = `box-node_${uuid.v4()}`
        box = addSpecificToNode(box)
        boxes.push(box)
      })
      if (boxes.length > 0) setNodes((nds) => [...nds, ...boxes]) // add the boxes to the nodes array
    }
    if (isInitialized) {
      createDefaultBoxes() // create default boxes to add to the workflow
    }
    // checkDuplicateModelNodes(nodes) // check for duplicate model nodes and show a warning
    setTreeData(createTreeFromNodes())
    // updateTrainModelNode(nodes, edges)
    // cleanTrainModelNode(nodes)
    // updateSplitNodesColumns(nodes)
  }, [nodes, edges, isInitialized])

  const createBoxNode = (position, node, id) => {
    const { nodeType, name, draggable, selectable, image, size, borderColor, selectedBorderColor } = node
    let newNode = {
      id: id,
      type: nodeType,
      name: name,
      draggable: draggable, // if draggable is not defined, it is set to true by default
      selectable: selectable, // if selectable is not defined, it is set to true by default
      position,
      style: {
        zIndex: -1
      }, // style of the node, used to set the zIndex of the node
      data: {
        // here is the data accessible by children components
        internal: {
          name: name,
          img: image,
          type: name.toLowerCase().replaceAll(" ", "_"),
          results: { checked: false, contextChecked: false },
          borderColor: borderColor, // borderColor is used to set the border color of the node
          selectedBorderColor: selectedBorderColor, // selectedBorderColor is used to set the border color of the node when it is selected
          subflowId: "MAIN", // subflowId is used to know which group the node belongs to
          hasRun: false
        },
        setupParam: {
          possibleSettings: {}
        },
        size: size, // size of the node, used to set the width and height of the node
        tooltipBy: "node" // this is a default value that can be changed in addSpecificToNode function see workflow.jsx for example
      }
    }
    if (nodeType == "analysisBoxNode") {
      newNode.data.setupParam = {
        input: ["model"],
        output: [],
        classes: "action analyze run endNode",
        possibleSettings: {
          plot: "auc",
          scale: "1"
        }
      }
    }
    return newNode
  }

  // When config is changed, we update the workflow
  useEffect(() => {
    if (config && Object.keys(config).length > 0) {
      updateScene(config)
      toast.success("Config file has been loaded successfully")
    } else {
      console.log("No config file found for this page, base workflow will be used")
    }
  }, [config])

  // Load the opened .rwfl scene (plain JSON) once its path is known.
  // Read asynchronously like the simulation scene: the mount run of the MLType effect below must see an empty canvas
  const sceneLoaded = useRef(false)
  useEffect(() => {
    if (sceneLoaded.current || !configPath) return
    sceneLoaded.current = true
    Promise.resolve()
      .then(() => loadJsonPath(configPath))
      .then((scene) => {
        if (scene?.nodes) {
          updateScene(scene)
          toast.success("Scene has been loaded successfully")
        } else {
          toast.warn("No saved nodes were found in this scene")
        }
      })
      .catch((error) => {
        console.error("Failed to load the scene:", error)
        toast.error("The scene could not be loaded")
      })
  }, [configPath])

  // when isResults is changed, we set the progressBar to completed state
  useEffect(() => {
    if (isResults) {
      setProgress({
        now: 100,
        currentLabel: "Done!"
      })
    }
  }, [isResults])

  useEffect(() => {
    if (networkChecked == {}) {
      updateColumnsIntersectionFromNetworkCheck({})
    }

    for (const id in networkChecked) {
      edges.forEach((edge) => {
        if (edge.source === id) {
          let targetNode = nodes.find((node) => node.id === edge.target)
          targetNode.data.internal.settings.intersectionColumns = columnsIntersectionFromNetworkCheck[id] || []
          targetNode.data.internal.settings.checkedClients = Object.keys(networkClients[edge.source]).filter((key) => networkClients[edge.source][key])
          updateNode({
            id: edge.target,
            updatedData: targetNode.data.internal
          })
        }
      })
    }
  }, [networkChecked, edges])

  // executed when the machine learning type is changed
  // it updates the possible settings of the nodes
  useEffect(() => {
    setNodes((nds) =>
      nds.map((node) => {
        // it's important that you create a new object here in order to notify react flow about the change
        node.data = {
          ...node.data
        }
        if (!node.id.includes("opt") && !node.id.startsWith("box-")) {
          let subworkflowType = node.data.internal.subflowId != "MAIN" ? "optimize" : "learning"
          node.data.setupParam.possibleSettings = deepCopy(staticNodesParams[subworkflowType][node.data.internal.type]["possibleSettings"][MLType])
          console.log(node.type)
          if (node.type == "trainModelNode") {
            node.data.setupParam.possibleSettingsTuning = deepCopy(staticNodesParams["optimize"]["tune_model"]["possibleSettings"][MLType])
            node.data.internal.checkedOptionsTuning = []
            node.data.internal.settingsTuning = {}
            node.data.internal.settingsCalibration = {}
            node.data.internal.settingsEnsembling = {}
          }
          node.data.internal.settings = {}
          node.data.internal.checkedOptions = []
          if (node.type == "selectionNode") {
            node.data.internal.selection = Object.keys(node.data.setupParam.possibleSettings)[0]
          }
        }
        return node
      })
    )
  }, [MLType])
  const handleIntersectionWithBox = (source, targets = []) => {
    // This function checks if the node is intersecting with a box node
    // If it is, it adds the intersection to the intersections array
    if (targets.length !== 0) {
      let newIntersections = targets.filter((int) => int.startsWith("box-"))
      newIntersections.forEach((int) => {
        if (!Object.keys(boxIntersections).includes(int) || boxIntersections[int].length == 0 || !boxIntersections[int].includes(source.id)) {
          setBoxIntersections((prev) => ({
            ...prev,
            [int]: [...new Set([...(prev[int] || []), source.id])]
          }))
        }
      })
      // Remove source.id from boxes not listed in targets
      Object.keys(boxIntersections).forEach((boxId) => {
        if (!newIntersections.includes(boxId) && boxIntersections[boxId]?.includes(source.id)) {
          setBoxIntersections((prev) => ({
            ...prev,
            [boxId]: prev[boxId].filter((item) => item !== source.id)
          }))
        }
      })
    } else {
      // Remove source.id from all box intersections
      Object.keys(boxIntersections).forEach((boxId) => {
        if (!boxIntersections[boxId]?.includes(source.id)) return
        setBoxIntersections((prev) => ({
          ...prev,
          [boxId]: prev[boxId].filter((item) => item !== source.id)
        }))
      })
    }
  }

  // executed when the nodes array and edges array are changed
  useEffect(() => {
    setTreeData(createTreeFromNodes())
  }, [nodes, edges])

  // execute this when groupNodeId change. I put it in useEffect because it assures groupNodeId is updated
  useEffect(() => {
    if (groupNodeId.id == "MAIN") {
      setWorkflowType(mode)
      hideNodesbut(groupNodeId.id)
    } else {
      setWorkflowType("rwflNetwork")
      hideNodesbut(groupNodeId.id)
    }
  }, [groupNodeId])

  // executed when intersections array is changed
  // it updates nodes and eges array
  useEffect(() => {
    // first, we add 'intersect' class to the nodes that are intersecting with OptimizeIO nodes
    setNodes((nds) =>
      nds.map((node) => {
        node.data = {
          ...node.data
        }
        node.className = ""
        intersections.forEach((intersect) => {
          if (intersect.targetId == node.id || intersect.sourceId == node.id) {
            node.className = "intersect"
          }
        })
        return node
      })
    )

    // then, we add the edges between the intersecting nodes and hide them to simulate the connection between the nodes
    // this is useful to create the recursive workflow automatically
    // it basically bypasses the optimize nodes
    setEdges((eds) => eds.filter((edge) => !edge.id.includes("opt"))) // remove all edges that are linked to optimize nodes
    intersections.forEach((intersect, index) => {
      if (intersect.targetId.includes("start")) {
        let groupNodeId = intersect.targetId.split(".")[1]
        let groupNodeIdConnections = edges.filter((eds) => eds.target == groupNodeId)
        groupNodeIdConnections.forEach((groupNodeIdConnection, index2) => {
          let edgeSource = groupNodeIdConnection.source
          let edgeTarget = intersect.sourceId
          setEdges((eds) =>
            addEdge(
              {
                source: edgeSource,
                sourceHandle: 0 + "_" + edgeSource, // we add 0_ because the sourceHandle always starts with 0_. Handles are created by a for loop so it represents an index
                target: edgeTarget,
                targetHandle: 0 + "_" + edgeTarget,
                id: index + "_" + index2 + edgeSource + "_" + edgeTarget + "_opt",
                hidden: true
              },
              eds
            )
          )
        })
      } else if (intersect.targetId.includes("end")) {
        let groupNodeId = intersect.targetId.split(".")[1]
        let groupNodeIdConnections = edges.filter((eds) => eds.source == groupNodeId)
        groupNodeIdConnections.forEach((groupNodeIdConnection, index2) => {
          let edgeSource = intersect.sourceId
          let edgeTarget = groupNodeIdConnection.target
          setEdges((eds) =>
            addEdge(
              {
                source: edgeSource,
                sourceHandle: 0 + "_" + edgeSource, // we add 0_ because the sourceHandle always starts with 0_. Handles are created by a for loop so it represents an index
                target: edgeTarget,
                targetHandle: 0 + "_" + edgeTarget,
                id: index + "_" + index2 + edgeSource + "_" + edgeTarget + "_opt",
                hidden: true
              },
              eds
            )
          )
        })
      }
    })
  }, [intersections, hasNewConnection])
  useEffect(() => {
    getWSAgents()
  }, [workflowType])

  const getWSAgents = () => {
    requestBackend(
      port,
      "/medfl/rw/ws/agents/" + pageId,
      {},
      (json) => {
        if (json.error) {
          // toast.error?.("Error: " + json.error)
          console.error("WS Agents error:", json.error)
        } else {
          // The API returns the list in response_message (could be array or JSON string)
          let agents = json || []
          if (typeof agents === "string") {
            try {
              agents = JSON.parse(agents)
            } catch {
              agents = []
            }
          }
          if (!Array.isArray(agents)) agents = []
          setSocketAgents(agents)
          // Keep selection in sync (preserve known selections, drop removed items)

          console.log("WS Agents set:", agents)
        }
      },
      (err) => {
        console.error(err)
      }
    )
  }
  // ========== Network view: one node per connected MEDfl site, on the machine it runs on ==========
  const [showIdleMachines, setShowIdleMachines] = useState(false) // also draw the tailnet machines without any MEDfl site
  const [networkSummary, setNetworkSummary] = useState(null) // { sites, machines, idle, unmatched, error }
  const networkSignature = useRef("")
  const networkLoadId = useRef(0) // answers of an older load (or one made before leaving the view) are ignored

  const isGeneratedNetworkNode = (node, subflowId) =>
    node.data?.internal?.subflowId === subflowId && !!node.data?.device && ["flrwServerNode", "flClientNode"].includes(node.data?.internal?.type)

  // a machine is online when Tailscale says so (else: seen in the last 5 minutes)
  const isMachineOnline = (device) => (typeof device.online === "boolean" ? device.online : Date.now() - new Date(device.lastSeen).getTime() < 5 * 60 * 1000)

  const loadNetwork = (force = false) => {
    const subflowId = groupNodeId.id
    const loadId = networkLoadId.current
    fetchTailnetDevices(port, pageId)
      .then((json) => {
        if (loadId !== networkLoadId.current || !json?.devices) return
        buildNetwork(json, subflowId, force)
      })
      .catch((err) => {
        if (loadId !== networkLoadId.current) return
        console.error(err)
        setNetworkSummary({ error: err.message })
        if (force) toast.error("Failed to load the Tailscale network: " + err.message + " (see Scripts > Tailscale)")
      })
  }

  const buildNetwork = (json, subflowId, force) => {
    const devices = json.devices
    const server = findServerDevice(devices)
    if (!server) {
      setNetworkSummary({ error: "No server found in the Tailscale network" })
      if (force) toast.error("No server found in the Tailscale network: connect this computer to the study tailnet (see Scripts > Tailscale)")
      return
    }
    const machines = findClientDevices(devices, server)
    // one entry per connected site, sorted by machine so the sites of a machine are side by side
    const sites = []
    ;[server, ...machines].forEach((device) => (device.agents || []).forEach((agent) => sites.push({ id: agent, device })))
    ;(json.unmatched_agents || []).forEach((agent) =>
      sites.push({
        id: agent.id,
        device: { id: `unknown-${agent.id}`, hostname: "unknown machine", os: "unknown", addresses: agent.address ? [agent.address] : [], online: true, lastSeen: new Date().toISOString() }
      })
    )
    sites.sort((a, b) => (a.device.hostname || "").localeCompare(b.device.hostname || "") || a.id.localeCompare(b.id))
    const idle = machines.filter((device) => !(device.agents || []).length)

    setNetworkSummary({ sites: sites.length, machines: new Set(sites.map((site) => site.device.id)).size, idle: idle.length, unmatched: (json.unmatched_agents || []).length })

    // rebuild only when something changed (keeps the nodes the user moved)
    const signature = JSON.stringify({
      subflowId,
      server: [server.id, isMachineOnline(server)],
      sites: sites.map((site) => [site.id, site.device.id]),
      idle: showIdleMachines ? idle.map((device) => [device.id, isMachineOnline(device)]) : []
    })
    if (!force && signature === networkSignature.current) return
    networkSignature.current = signature

    // layout: the server on the left, the sites in a column (a gap between machines), the idle machines in a second column
    const sitePositions = []
    let y = 0
    sites.forEach((site, i) => {
      if (i > 0 && site.device.id !== sites[i - 1].device.id) y += 50
      sitePositions.push(y)
      y += 140
    })
    const columnHeight = Math.max(y - 140, 0)

    const makeNode = (id, type, name, device, extra) => ({
      id,
      type,
      position: extra.position,
      hidden: false,
      data: {
        setupParam: networkNodeSetupParam(type),
        internal: {
          name,
          type,
          subflowId,
          settings: {},
          checkedOptions: [],
          code: "",
          hasWarning: { state: false },
          img: type === "flrwServerNode" ? "server.png" : "node.png"
        },
        tooltipBy: "node",
        device,
        isOnWs: extra.isOnWs,
        networkRole: extra.role, // "server", "site" or "machine" (see flow/node.jsx)
        siteMachine: extra.siteMachine
      }
    })

    const serverNodeId = `${subflowId}-server-${server.id}`
    const serverNode = makeNode(serverNodeId, "flrwServerNode", server.hostname, server, {
      position: { x: 0, y: columnHeight / 2 },
      isOnWs: isMachineOnline(server),
      role: "server"
    })
    const siteNodes = sites.map((site, i) =>
      makeNode(`${subflowId}-site-${site.id}`, "flClientNode", site.id, site.device, {
        position: { x: 400, y: sitePositions[i] },
        isOnWs: true,
        role: "site",
        siteMachine: site.device
      })
    )
    const idleNodes = showIdleMachines
      ? idle.map((device, i) =>
          makeNode(`${subflowId}-machine-${device.id}`, "flClientNode", device.hostname, device, {
            position: { x: 760, y: i * 140 },
            isOnWs: false,
            role: "machine"
          })
        )
      : []
    const newEdges = siteNodes.map((node) => ({
      id: `edge-${node.id}`,
      source: serverNodeId,
      target: node.id,
      sourceHandle: `0_${serverNodeId}`,
      targetHandle: `0_${node.id}`,
      type: "default"
    }))

    // replace the nodes generated before in this network (also the per-machine nodes of older scenes)
    setNodes((prev) => {
      const removed = new Set(prev.filter((node) => isGeneratedNetworkNode(node, subflowId)).map((node) => node.id))
      setEdges((prevEdges) => [...prevEdges.filter((edge) => !removed.has(edge.source) && !removed.has(edge.target)), ...newEdges])
      return [...prev.filter((node) => !removed.has(node.id)), serverNode, ...siteNodes, ...idleNodes]
    })
  }

  // load the network when its view opens, then every 10 seconds while it is open (sites connect and disconnect)
  useEffect(() => {
    networkLoadId.current += 1 // leaving or changing the view cancels the loads in progress
    if (workflowType !== "rwflNetwork" || groupNodeId.id === "MAIN") return
    networkSignature.current = ""
    loadNetwork(true)
    const interval = setInterval(() => loadNetwork(false), 10000)
    return () => {
      clearInterval(interval)
      networkLoadId.current += 1
    }
  }, [workflowType, groupNodeId.id, showIdleMachines])

  /**
   *
   * @param {String} activeSubflowId id of the group that is active
   *
   * This function hides the nodes and edges that are not in the active group
   * each node has a subflowId that is the id of the group it belongs to
   * if the subflowId is not equal to the activeNodeId, then the node is hidden
   *
   */
  const hideNodesbut = (activeSubflowId) => {
    setNodes((nodes) =>
      nodes.map((node) => {
        node = {
          ...node
        }
        node.hidden = node.data.internal.subflowId != activeSubflowId
        return node
      })
    )

    console.log("theeees ere  the é , é ", edges)

    setEdges((edges) =>
      edges.map((edge) => {
        edge = {
          ...edge
        }
        edge.hidden =
          nodes.find((node) => node.id === edge.source).data.internal.subflowId != activeSubflowId || nodes.find((node) => node.id === edge.target).data.internal.subflowId != activeSubflowId
        return edge
      })
    )
  }

  /**
   * @returns {Object} updated tree data
   *
   * This function creates the tree data from the nodes array
   * it is used to create the recursive workflow
   */
  const createTreeFromNodes = () => {
    // recursively create tree from nodes
    const createTreeFromNodesRec = (node) => {
      let children = {}

      edges.forEach((edge) => {
        if (edge.source == node.id) {
          let targetNode = deepCopy(nodes.find((node) => node.id === edge.target))
          // if (targetNode.type != "groupNode") {
          let subIdText = ""
          let subflowId = targetNode.data.internal.subflowId
          if (subflowId != "MAIN") {
            subIdText = deepCopy(nodes.find((node) => node.id == subflowId)).data.internal.name + "."
          }
          children[targetNode.id] = {
            id: targetNode.id,
            label: subIdText + targetNode.data.internal.name,
            nodes: createTreeFromNodesRec(targetNode)
          }
          // }
        }
      })
      return children
    }

    let treeMenuData = {}
    edges.forEach((edge) => {
      let sourceNode = deepCopy(nodes.find((node) => node.id === edge.source))
      if (sourceNode.data.setupParam.classes.split(" ").includes("startNode")) {
        treeMenuData[sourceNode.id] = {
          id: sourceNode.id,
          label: sourceNode.data.internal.name,
          nodes: createTreeFromNodesRec(sourceNode)
        }
      }
    })

    return treeMenuData
  }

  /**
   * @param {Object} event event object
   * @param {Object} node node object
   *
   * This function is called when a node is dragged
   * It checks if the node is intersecting with another node
   * If it is, it adds the intersection to the intersections array
   */
  const onNodeDrag = useCallback(
    (event, node) => {
      const intersectingNodes = getIntersectingNodes(node)
      let rawIntersects = intersectingNodes.map((n) => n.id)

      // Handle intersection with box nodes
      handleIntersectionWithBox(node, rawIntersects)

      // Filter out nodes that are not in the same subflow as the current node
      rawIntersects = rawIntersects.filter((n) => nodes.find((node) => node.id == n).data.internal.subflowId == node.data.internal.subflowId)
      let isNew = false

      // clear all intersections associated with
      let newIntersections = intersections.filter((int) => int.sourceId !== node.id && int.targetId !== node.id)

      // add new intersections
      rawIntersects.forEach((rawIntersect) => {
        // if the node is not a optimize node, it can't intersect with an optimize node
        // this a XOR logic gate so only true when only one of the two is true
        if (node.id.includes("opt") ^ rawIntersect.includes("opt")) {
          if (node.id.includes("opt")) {
            newIntersections = newIntersections.concat({
              sourceId: rawIntersect,
              targetId: node.id
            })
          } else if (rawIntersect.includes("opt")) {
            newIntersections = newIntersections.concat({
              sourceId: node.id,
              targetId: rawIntersect
            })
          }
          newIntersections = removeDuplicates(newIntersections)
          isNew = true
          setIntersections(newIntersections)
        }
      })
      if (!isNew) {
        if (node.id.includes("opt")) {
          setIntersections((intersects) => intersects.filter((int) => int.targetId !== node.id))
        } else {
          setIntersections((intersects) => intersects.filter((int) => int.sourceId !== node.id))
        }
      }

      // red outline when the node leaves the box of its section (only a warning, the run is not blocked)
      setNodes((nds) => {
        const current = nds.find((n) => n.id === node.id)
        if (!current) return nds
        const wanted = isMisplaced({ ...current, position: node.position }, nds) ? "misplaced" : ""
        if ((current.data?.className || "") === wanted) return nds
        return nds.map((n) => (n.id === node.id ? { ...n, data: { ...n.data, className: wanted } } : n))
      })
    },
    [nodes, intersections]
  )

  /**
   *
   * this function handles loading a json file to the editor
   * it is called when the user clicks on the load button
   * it checks if the user wants to import a new experiment because it erase the current one
   * it then loads the json file and creates the nodes and edges
   */
  const onLoad = useCallback(() => {
    let confirmation = true
    if (nodes.length > 0) {
      confirmation = confirm("Are you sure you want to import a new experiment?\nEvery data will be lost.")
    }
    if (confirmation) {
      const restoreFlow = async () => {
        const newScene = await loadJsonSync()
        updateScene(newScene)
      }

      restoreFlow()
    }
  }, [setNodes, setViewport, nodes])

  /**
   *
   * @param {Object} newScene new scene to update the workflow
   *
   * This function updates the workflow with the new scene
   */
  const updateScene = (loadedScene) => {
    console.log("Scene updating", loadedScene)
    if (loadedScene) {
      if (Object.keys(loadedScene).length > 0) {
        // the former Federated SHAP / Federated Holdout nodes of older scenes become Post-training options
        const { scene: newScene, postTraining: scenePostTraining, migrated, warnings } = migrateScene(loadedScene, true)
        setPostTraining(scenePostTraining)
        if (migrated) toast.info("The SHAP / Federated Holdout nodes of this scene were moved to the Post-training options (top right). Save the scene to keep this change.")
        warnings.forEach((warning) => toast.warn(warning))
        Object.values(newScene.nodes).forEach((node) => {
          // the boxes stay locked; the other nodes are draggable (older scenes saved draggable: false
          // when the results pane was open, which made a node drag pan the whole canvas)
          node.draggable = !node.id.startsWith("box-")
          delete node.dragging
          if (!node.id.includes("opt")) {
            let subworkflowType = node.data.internal.subflowId != "MAIN" ? "rwflNetwork" : mode
            let setupParams = deepCopy(staticNodesParams[subworkflowType][node.data.internal.type])
            if (!setupParams && ["flrwServerNode", "flClientNode"].includes(node.data.internal.type)) {
              setupParams = networkNodeSetupParam(node.data.internal.type)
            }

            node.data.setupParam = setupParams
          }
        })
        const { x = 0, y = 0, zoom = 1 } = newScene.viewport
        setMLType(newScene.MLType)
        setNodes(markMisplacedNodes(newScene.nodes || []))
        setEdges(newScene.edges || [])
        setViewport({ x, y, zoom })
        setIntersections(newScene.intersections || [])
      }
    }
  }

  /**
   * @param {Object} id id of the node to delete
   *
   * This function is called when the user clicks on the delete button of a node
   * It deletes the node and its edges
   * If the node is a group node, it deletes all the nodes inside the group node
   */
  const onDeleteNode = useCallback((id) => {
    console.log("delete node", id)
    console.log("nodes before delete", nodes)
    console.log("edges before delete", edges)
    setNodes((nds) =>
      nds.reduce((filteredNodes, n) => {
        if (n.id !== id) {
          filteredNodes.push(n)
        }
        if (n.type == "groupNode") {
          let childrenNodes = nds.filter((node) => node.data.internal.subflowId == id)
          childrenNodes.forEach((node) => {
            onDeleteNode(node.id)
          })
        }
        return filteredNodes
      }, [])
    )
    setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id))
    setIntersections((ints) =>
      ints.reduce((filteredInts, n) => {
        if (n.sourceId !== id && n.targetId !== id) {
          filteredInts.push(n)
        }
        return filteredInts
      }, [])
    )
  }, [])

  /**
   *
   * @param {Object} newNode base node object
   * @param {String} associatedNode id of the parent node if the node is a sub-group node
   * @returns
   */
  const addSpecificToNode = (newNode, associatedNode) => {
    // if the node is not a static node for a optimize subflow, it needs possible settings
    let setupParams = {}
    if (!newNode.id.includes("opt") && !newNode.id.startsWith("box-")) {
      setupParams = deepCopy(staticNodesParams[workflowType][newNode.data.internal.type])
      setupParams.possibleSettings = {}
      if (newNode.type == "trainModelNode") {
        let setupParamsTuning = deepCopy(staticNodesParams["optimize"]["tune_model"])
        setupParams.possibleSettingsTuning = setupParamsTuning["possibleSettings"][MLType]
        newNode.data.internal.checkedOptionsTuning = []
        newNode.data.internal.settingsTuning = {}
        newNode.data.internal.settingsCalibration = {}
        newNode.data.internal.settingsEnsembling = {}
      }
    }
    newNode.id = `${newNode.id}${associatedNode ? `.${associatedNode}` : ""}` // if the node is a sub-group node, it has the id of the parent node seperated by a dot. useful when processing only ids
    newNode.hidden = newNode.type == "optimizeIO"
    newNode.zIndex = newNode.type == "optimizeIO" ? 1 : 1010
    newNode.data.tooltipBy = "type"
    // if analysis box, add input and output
    if (newNode.type == "analysisBoxNode") {
      setupParams = {
        ...newNode.data.setupParam,
        input: ["model"],
        output: [],
        classes: "action analyze run endNode",
        possibleSettings: {
          plot: "auc",
          scale: "1"
        }
      }
    }
    newNode.data.setupParam = setupParams
    newNode.data.internal.nameID = newNode.data.setupParam.nameID
    newNode.data.internal.code = ""
    newNode.className = setupParams.classes

    let tempDefaultSettings = {}
    if (newNode.data.setupParam.possibleSettings && newNode.type !== "splitNode") {
      "default" in newNode.data.setupParam.possibleSettings &&
        Object.entries(newNode.data.setupParam.possibleSettings.default).map(([settingName, setting]) => {
          tempDefaultSettings[settingName] = defaultValueFromType[setting.type]
        })
    } else if (newNode.data.setupParam.possibleSettings && newNode.type == "splitNode") {
      const settings = newNode.data.setupParam.possibleSettings.default || newNode.data.setupParam.possibleSettings

      Object.entries(settings).forEach(([settingName, setting]) => {
        if (!setting) return

        if (setting.hasOwnProperty("type")) {
          tempDefaultSettings[settingName] = setting.default_val ?? defaultValueFromType[setting.type] ?? null
        } else if (typeof setting === "object") {
          tempDefaultSettings[settingName] = tempDefaultSettings[settingName] || {}

          Object.entries(setting).forEach(([name, actualSetting]) => {
            if (!actualSetting) return

            if (actualSetting.hasOwnProperty("type")) {
              tempDefaultSettings[settingName][name] = actualSetting.default_val ?? defaultValueFromType[actualSetting.type] ?? null
            } else if (typeof actualSetting === "object") {
              tempDefaultSettings[settingName][name] = {}

              Object.entries(actualSetting).forEach(([name2, actualSetting2]) => {
                tempDefaultSettings[settingName][name][name2] = actualSetting2?.default_val ?? null
              })
            }
          })
        }
      })
    }
    newNode.data.internal.settings = tempDefaultSettings

    newNode.data.internal.selection = newNode.type == "selectionNode" && Object.keys(setupParams.possibleSettings)[0]
    newNode.data.internal.checkedOptions = []

    newNode.data.internal.subflowId = !associatedNode ? groupNodeId.id : associatedNode
    newNode.data.internal.hasWarning = { state: false }

    return newNode
  }

  /**
   *
   * @param {String} id id of the node to execute
   *
   * This function is called when the user clicks on the run button of a node
   * It executes the pipelines finishing with this node
   */
  const runNode = useCallback(
    (id) => {
      // setRunModal(true)
      console.log(id)
    },
    [reactFlowInstance, MLType, nodes, edges, intersections]
  )

  /**
   * Get the byte size of the json object
   * @param {Object} json json object
   * @param {String} sizeType type of the size (bytes, kb, mb)
   * @returns {Number} byte size of the json object
   */
  // const getByteSize = (json, sizeType) => {
  //   if (sizeType == undefined) {
  //     sizeType = "bytes"
  //   }
  //   if (json != null && json != undefined) {
  //     let size = new Blob([JSON.stringify(json)]).size
  //     if (sizeType == "bytes") {
  //       return size
  //     } else if (sizeType == "kb") {
  //       return size / 1024
  //     } else if (sizeType == "mb") {
  //       return size / 1024 / 1024
  //     }
  //   }
  // }

  /**
   * Get the fl workflow settings
   */

  const getFlSettings = (nodes) => {
    nodes.map((node) => {
      // DatasetNode
      if (node.type === "masterDatasetNode") {
        setflWorkflowSettings({
          ...flWorkflowSettings,
          masterDataset: node.data.internal.settings
        })
      }
    })
  }

  /**
   * execute the whole workflow
   */
  const onRun = useCallback(() => {
    const postTrainingErrors = validatePostTraining(postTraining, true)
    if (postTrainingErrors.length) {
      postTrainingErrors.forEach((error) => toast.error(error))
      return
    }
    setServerRunning(true)
  }, [reactFlowInstance, MLType, nodes, edges, intersections, configPath, postTraining])

  /**
   *
   * @param {String} path The path of the folder where the scene will be created
   * @param {String} sceneName The name of the scene
   * @param {String} extension The extension of the scene
   */
  const createSceneContent = async (path, sceneName, extension, useMedStandard) => {
    const emptyScene = { useMedStandard: useMedStandard }
    // create custom zip file
    console.log("zipFilePath", Path.join(path, sceneName + "." + extension))
    await createZipFileSync(Path.join(path, sceneName + "." + extension), async (path) => {
      // do custom actions in the folder while it is unzipped
      await MEDDataObject.writeFileSync(emptyScene, path, "metadata", "json")
    })
  }
  /**
   * save the workflow as a json file
   */
  const onSave = useCallback(
    async (scean) => {
      let dirPath = ""
      if (reactFlowInstance) {
        console.log("Saving scene", scean)
        const flow = deepCopy(reactFlowInstance.toObject())
        flow.MLType = MLType
        console.log("flow debug", flow)
        flow.nodes.forEach((node) => {
          node.data.setupParam = null
          // interaction state of the canvas, restored when the scene is loaded
          delete node.draggable
          delete node.dragging
          delete node.selected
        })
        flow.intersections = intersections
        flow.postTraining = postTraining
        if (configPath && configPath != "") {
          // 1. grab just “fileName.exe”
          const base = configPath.slice(configPath.lastIndexOf("/") + 1)
          // 2. drop everything after the last “.”
          const nameWithoutExt = base.slice(0, base.lastIndexOf("."))

          dirPath = configPath.substring(0, configPath.lastIndexOf("/"))

          await MedDataObject.writeFileSync(flow, dirPath, nameWithoutExt, "rwfl")

          toast.success("Scene has been saved successfully")
        } else {
          const now = new Date()
          const pad = (n) => String(n).padStart(2, "0")
          const timestamp = [now.getUTCFullYear(), pad(now.getUTCMonth() + 1), pad(now.getUTCDate())].join("") + "_" + [pad(now.getUTCHours()), pad(now.getUTCMinutes()), pad(now.getUTCSeconds())].join("")

          let configPath = globalData["ROOT"].path + "/EXPERIMENTS"

          const folderName = "FL_RW_" + scean + "_" + timestamp

          MedDataObject.createFolderFromPath(configPath + "/FL")
          MedDataObject.createFolderFromPath(configPath + "/FL/Sceans")
          MedDataObject.createFolderFromPath(configPath + "/FL/Sceans/" + folderName)
          MedDataObject.createFolderFromPath(configPath + "/FL/Sceans/" + folderName + "/models")
          MedDataObject.createFolderFromPath(configPath + "/FL/Sceans/" + folderName + "/notebooks")

          dirPath = configPath + "/FL/Sceans/" + folderName

          await MedDataObject.writeFileSync(flow, dirPath, scean, "rwfl")

          toast.success("Scene has been saved successfully")
        }

        return dirPath
      }
    },

    [reactFlowInstance, MLType, intersections, postTraining]
  )

  /**
   * Clear the canvas if the user confirms
   */
  const onClear = useCallback(() => {
    let confirmation = confirm("Are you sure you want to clear the canvas?\nEvery data will be lost.")
    if (confirmation) {
      setNodes([])
      setEdges([])
      setIntersections([])
      setPostTraining(defaultPostTraining(true))
    }
  }, [])

  useEffect(() => {
    console.log(scenName)
  }, [scenName])

  /**
   * Set the subflow id to null to go back to the main workflow
   */
  const onBack = useCallback(() => {
    changeSubFlow("MAIN")
  }, [])

  const getConfigs = (tree, i, result = []) => {
    let nodes = {}
    Object.keys(tree)?.map((nod) => {
      if (nodes[tree[nod].label]) {
        nodes[tree[nod].label] = [...nodes[tree[nod].label], tree[nod]]
      } else {
        nodes[tree[nod].label] = [tree[nod]]
      }
    })

    Object.keys(nodes).map((node) => {
      let initArray = nodes[node]
      initArray.map((ar, index) => {
        if (i == 0) {
          result.push({
            [ar.label]: ar
          })
        } else {
          if (index == 0) {
            result[result.length - 1] = {
              ...result[result.length - 1],
              [ar.label]: ar
            }
          } else {
            result.push({
              ...result[result.length - 1],
              [ar.label]: ar
            })
          }
        }

        result = getConfigs(ar.nodes, i + 1, result)
      })
    })

    return result
  }

  const duplicateNode = (id) => {
    const nodeToDuplicate = nodes.find((node) => node.id === id)
    if (!nodeToDuplicate) return

    const newNode = {
      ...deepCopy(nodeToDuplicate),
      id: getId(),
      position: {
        x: nodeToDuplicate.position.x + 40,
        y: nodeToDuplicate.position.y + 100
      }
    }

    setNodes((nds) => [...nds, newNode])
  }
  return (
    <>
      {/* RUN the fl pipeline modal  */}
      {/* <ServerLogosModal
        nodes={nodes}
        show={serverRunning}
        onHide={() => {
          setServerRunning(false)
        }}
        onSaveScean={onSave}
        setRunServer={setRunServer}
        configs={getConfigs(treeData, 0)}
      ></ServerLogosModal> */}

      <NewServerLogsModal
        nodes={nodes}
        show={serverRunning}
        onHide={() => {
          setServerRunning(false)
        }}
        onSaveScean={onSave}
        setRunServer={setRunServer}
        configs={getConfigs(treeData, 0)}
        datasetConfig={datasetConfiguration}
        postTraining={postTraining}
      ></NewServerLogsModal>

      <ManageScriptsModal onHide={() => setShowScriptConfigs(false)} show={showScriptConfigs} />
      {/* the network check also looks for the holdout file of the holdout test (Post-training options, holdout.csv by default) */}
      <NewtworkCheckModal
        onHide={() => setShowNetworkCheckModal(false)}
        show={showNetworkCheckModal}
        setNetworkChecked={setNetworkChecked}
        networkChecked={networkChecked}
        holdoutFileName={postTraining.holdout.settings.holdoutFileName || DEFAULT_HOLDOUT_FILE}
        holdoutRequired={postTraining.holdout.enabled}
      />
      <ClientDatasetModal setDatasetConfiguration={setDatasetConfiguration} onHide={() => setShowClientsDatasetModal(false)} show={showClientsDatasetModal} clients={socketAgents} />
      <Modal show={isSaveModal} onHide={() => openSaveModal(false)}>
        <Modal.Header>
          <Modal.Title> Save scean</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <FlInput
            name="file name"
            settingInfos={{
              type: "string",
              tooltip: "<p>Specify a data file (xlsx, csv, json)</p>"
            }}
            currentValue={scenName}
            onInputChange={(e) => {
              setSceanName(e.value)
              console.log(e.value)
              console.log(scenName)
            }}
            setHasWarning={() => {}}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button label="Save Scean" icon="pi pi-save" className="p-button-primary" onClick={() => onSave(scenName)} disabled={!scenName || scenName == ""}></Button>
        </Modal.Footer>
      </Modal>
      <FlWorflowBase
        workflowType={workflowType}
        // mandatory props
        mandatoryProps={{
          reactFlowInstance: reactFlowInstance,
          setReactFlowInstance: setReactFlowInstance,
          addSpecificToNode: addSpecificToNode,
          nodeTypes: nodeTypes,
          nodes: nodes,
          setNodes: setNodes,
          onNodesChange: onNodesChange,
          edges: edges,
          setEdges: setEdges,
          onEdgesChange: onEdgesChange,
          runNode: runNode,
          duplicateNode: duplicateNode
        }}
        // optional props
        onDeleteNode={onDeleteNode}
        groupNodeHandlingDefault={() => {}}
        onNodeDrag={onNodeDrag}
        uiTopLeft={
          <>
            {workflowType == "rwflNetwork" && (
              <div className="d-flex gap-2">
                <Button
                  badge={!networkChecked[groupNodeId.id] ? "!" : ""}
                  badgeClassName="p-badge-danger"
                  icon="pi pi-verified"
                  rounded
                  outlined={!networkChecked[groupNodeId.id]}
                  severity={!networkChecked[groupNodeId.id] ? "secondary" : "success"}
                  label={!networkChecked[groupNodeId.id] ? "Check Network" : "network checked"}
                  onClick={() => setShowNetworkCheckModal(!showNetworkCheckModal)}
                />
                <Button icon="pi pi-refresh" rounded outlined severity="secondary" tooltip="Refresh the network" tooltipOptions={{ position: "bottom" }} onClick={() => loadNetwork(true)} />
                {networkSummary && (
                  <div className="d-flex align-items-center gap-2 small text-muted bg-white rounded px-2" style={{ border: "1px solid #dee2e6" }}>
                    {networkSummary.error ? (
                      <span className="text-danger">{networkSummary.error}</span>
                    ) : (
                      <>
                        <span>
                          <strong>{networkSummary.sites}</strong> site{networkSummary.sites === 1 ? "" : "s"} connected on <strong>{networkSummary.machines}</strong> machine
                          {networkSummary.machines === 1 ? "" : "s"}
                        </span>
                        {networkSummary.idle > 0 && (
                          <>
                            <span>·</span>
                            <span>
                              {networkSummary.idle} other machine{networkSummary.idle === 1 ? "" : "s"} without a MEDfl site
                            </span>
                            <Button
                              label={showIdleMachines ? "Hide" : "Show"}
                              link
                              size="small"
                              className="p-0"
                              onClick={() => setShowIdleMachines(!showIdleMachines)}
                            />
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        }
        // reprensents the visual over the workflow
        uiTopRight={
          <>
            {workflowType == mode && (
              <div className="d-flex gap-2 align-items-center">
                <PostTrainingPanel value={postTraining} onChange={setPostTraining} realWorld />
                {isServerRunning && (
                  <Button variant="success" onClick={onRun}>
                    Show results
                  </Button>
                )}
                <BtnDiv
                  buttonsList={
                    isServerRunning
                      ? [
                          { type: "clear", onClick: onClear },
                          {
                            type: "save",
                            onClick: () => {
                              configPath != "" ? onSave() : openSaveModal(true)
                            }
                          },
                          { type: "load", onClick: onLoad }
                        ]
                      : [
                          // { type: "run", onClick: onRun, disabled: !networkChecked || !canRun },
                          { type: "run", onClick: onRun, disabled: false },
                          { type: "clear", onClick: onClear },
                          {
                            type: "save",
                            onClick: () => {
                              configPath != "" ? onSave() : openSaveModal(true)
                            }
                          },
                          { type: "load", onClick: onLoad }
                        ]
                  }
                />
              </div>
            )}
            {workflowType == "rwflNetwork" && (
              <div className="d-flex gap-2">
                <Button icon="pi pi-file" rounded outlined severity="secondary" label="Scripts" onClick={() => setShowScriptConfigs(!showScriptConfigs)} />
                {/* <Button icon="pi pi-database" rounded outlined severity="secondary" label="Database" onClick={() => setShowClientsDatasetModal(!showClientsDatasetModal)} /> */}
              </div>
            )}
          </>
        }
        uiTopCenter={
          <>
            {workflowType == "rwflNetwork" && (
              <>
                <div>
                  {groupNodeId.id != mode && (
                    <div className="subFlow-title">
                      Network
                      <BtnDiv
                        buttonsList={[
                          {
                            type: "back",
                            onClick: onBack
                          }
                        ]}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
            {workflowType == "rwfl" && (
              <>
                <div>
                  {groupNodeId.id != mode && (
                    <div className="subFlow-title d-flex gap-2 align-items-center">
                      Real world
                      <FaGlobe size={22} />
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        }
        ui={
          <>
            {/* bottom center - progress bar */}
            <div className="panel-bottom-center">
              {isProgressUpdating && (
                <ProgressBarRequests
                  progressBarProps={{ animated: true, variant: "success" }}
                  isUpdating={isProgressUpdating}
                  setIsUpdating={setIsProgressUpdating}
                  progress={progress}
                  setProgress={setProgress}
                  requestTopic={"learning/progress/" + pageId}
                />
              )}
            </div>
          </>
        }
      />
    </>
  )
}

export default MedflrwWorkflow
