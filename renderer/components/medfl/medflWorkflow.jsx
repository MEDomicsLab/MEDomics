/* eslint-disable no-prototype-builtins */

import React, { useState, useCallback, useMemo, useEffect, useContext, useRef } from "react"
import { toast } from "react-toastify"
import { useNodesState, useEdgesState, useReactFlow, addEdge } from "reactflow"
import { loadJsonSync } from "../../utilities/fileManagementUtils"
import { requestBackend } from "../../utilities/requests"
import BtnDiv from "../flow/btnDiv"
import ProgressBarRequests from "../generalPurpose/progressBarRequests"
import { PageInfosContext } from "../mainPages/moduleBasics/pageInfosContext"
import { FlowFunctionsContext } from "../flow/context/flowFunctionsContext"
import { FlowResultsContext } from "../flow/context/flowResultsContext"
import { EXPERIMENTS, WorkspaceContext } from "../workspace/workspaceContext"
import { ErrorRequestContext } from "../generalPurpose/errorRequestContext.jsx"
import uuid from "react-native-uuid"
// import { createZipFileSync, modifyZipFileSync } from "../../utilities/customZipFile.js"
import { createZipFileSync, modifyZipFileSync } from "../../utilities/customZipFile.js"

import { UUID_ROOT, DataContext } from "../workspace/dataContext"

import Path from "path"
import fs from "fs"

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
import PostTrainingPanel from "./postTraining/PostTrainingPanel.jsx"
import { defaultPostTraining, migrateScene, validatePostTraining } from "./postTraining/postTraining"
import { isMisplaced, markMisplacedNodes } from "./misplacedNodes"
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
import { Modal } from "react-bootstrap"
import FlInput from "./flInput"
import { FaLaptop } from "react-icons/fa6"

import boxNode from "../learning/nodesTypes/boxNode.jsx"
import analysisBoxNode from "../learning/nodesTypes/analysisBoxNode.jsx"
import { MEDDataObject } from "../workspace/NewMedDataObject.js"

const staticNodesParams = nodesParams // represents static nodes parameters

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
const MedflWorkflow = ({ setWorkflowType, workflowType }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]) // nodes array, setNodes is used to update the nodes array, onNodesChange is a callback hook that is executed when the nodes array is changed
  const [edges, setEdges, onEdgesChange] = useEdgesState([]) // edges array, setEdges is used to update the edges array, onEdgesChange is a callback hook that is executed when the edges array is changed
  const [reactFlowInstance, setReactFlowInstance] = useState(null) // reactFlowInstance is used to get the reactFlowInstance object important for the reactFlow library
  const [MLType, setMLType] = useState("classification") // MLType is used to know which machine learning type is selected
  const { setViewport } = useReactFlow() // setViewport is used to update the viewport of the workflow
  const [treeData, setTreeData] = useState({}) // treeData is used to set the data of the tree menu
  const { getIntersectingNodes } = useReactFlow() // getIntersectingNodes is used to get the intersecting nodes of a node
  const [intersections, setIntersections] = useState([]) // intersections is used to store the intersecting nodes related to optimize nodes start and end
  const [isProgressUpdating, setIsProgressUpdating] = useState(false) // progress is used to store the progress of the workflow execution
  const [progress, setProgress] = useState({
    now: 0,
    currentLabel: ""
  })

  const [boxIntersections, setBoxIntersections] = useState({})

  const [flWorkflowSettings, setflWorkflowSettings] = useState({})
  const [showRunModal, setRunModal] = useState(false)

  const [isUpdating, setIsUpdating] = useState(false) // we use this to store the progress value of the dashboard

  const [flConfigFile, setConfigFile] = useState({ path: "" })
  const [showDBconfigModal, setDBModal] = useState(false)
  // const [showConfigModal, setconfigModal] = useState(true)

  const [optimResults, setOptimResults] = useState(null)
  const [optimType, setOptimType] = useState("")

  const [isSaveModal, openSaveModal] = useState(false)
  const [scenName, setSceanName] = useState("")
  const [isInitialized, setIsInitialized] = useState(true)

  const { groupNodeId, changeSubFlow, hasNewConnection } = useContext(FlowFunctionsContext)
  const { config, pageId, configPath } = useContext(PageInfosContext) // used to get the page infos such as id and config path
  const { updateFlowResults, isResults } = useContext(FlowResultsContext)
  const { canRun } = useContext(FlowInfosContext)
  const { port } = useContext(WorkspaceContext)
  const { setError } = useContext(ErrorRequestContext)

  const { globalData } = useContext(DataContext)

  // Path of the .fl scene of this page: the opened scene (the page id is its workspace id), or the one saved from this page
  const [savedScenePath, setSavedScenePath] = useState("")
  const scenePath = configPath || savedScenePath || (globalData[pageId]?.type == "fl" ? globalData[pageId].path || "" : "")
  const sceneLoaded = useRef(false)

  const [allConfigResults, setAllresults] = useState([])

  // SHAP, holdout test, threshold optimization and model saving, run after training (saved with the scene)
  const [postTraining, setPostTraining] = useState(() => defaultPostTraining(false))

  const { updatePipelineConfigs } = useMEDflContext()

  // declare node types using useMemo hook to avoid re-creating component types unnecessarily (it memorizes the output) https://www.w3schools.com/react/react_usememo.asp
  const nodeTypes = useMemo(
    () => ({
      standardNode: StandardNode,
      groupNode: NetworkNode,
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
      boxNode: boxNode,
      analysisBoxNode: analysisBoxNode
    }),
    []
  )

  // When config is changed, we update the workflow
  useEffect(() => {
    if (config && Object.keys(config).length > 0) {
      updateScene(config)
      toast.success("Config file has been loaded successfully")
    } else {
      console.log("No config file found for this page, base workflow will be used")
    }
  }, [config])

  // Load the opened scene once its path is known (globalData can arrive after the first render)
  useEffect(() => {
    if (sceneLoaded.current || !scenePath || !fs.existsSync(scenePath)) return
    sceneLoaded.current = true
    modifyZipFileSync(scenePath, async (folder) => {
      // the scene is in metadata.json; scenes saved before it was fixed kept it in <name>.fl inside the zip
      const candidates = ["metadata.json", ...fs.readdirSync(folder).filter((file) => file.endsWith(".fl"))]
      for (const file of candidates) {
        const filePath = Path.join(folder, file)
        if (!fs.existsSync(filePath)) continue
        try {
          const content = JSON.parse(await fs.promises.readFile(filePath, "utf8"))
          if (content?.nodes) return content
        } catch {
          // empty or invalid file, try the next one
        }
      }
      return null
    })
      .then((scene) => {
        if (scene) {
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
  }, [scenePath])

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
          size: { width: 700, height: 1000 },
          borderColor: "rgba(173, 230, 150, 0.8)",
          selectedBorderColor: "rgb(255, 187, 0)"
        },
        "box-initialization"
      )
      let trainBox = createBoxNode(
        { x: 800, y: 0 },
        {
          nodeType: "boxNode",
          name: "Training",
          draggable: false,
          selectable: true,
          image: "",
          size: { width: 1000, height: 1000 },
          borderColor: "rgba(120, 170, 235, 0.8)",
          selectedBorderColor: "rgb(255, 187, 0)"
        },
        "box-training"
      )

      // SHAP and the holdout test are Post-training options now (no Explainability / Evaluation boxes)
      const newBoxes = [initBox, trainBox]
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

  const checkDuplicateModelNodes = (nodes) => {
    const duplicateNodes = nodes.filter((node, index) => node.data.internal.nameID && nodes.findIndex((n) => n.data.internal.nameID === node.data.internal.nameID) !== index)
    if (duplicateNodes.length > 0) {
      const nonDuplicateNodes = nodes.filter((node) => !duplicateNodes.includes(node))
      duplicateNodes.forEach((node) => {
        if (node.data.internal.hasWarning && !node.data.internal.hasWarning.state) {
          node.data.internal.hasWarning = { state: true, tooltip: <p>This node shares the same ID with another node. To avoid conflicts, please update it.</p> }
          setNodes((nds) =>
            nds.map((n) => {
              if (n.id === node.id) {
                n.data.internal = node.data.internal
              }
              return n
            })
          )
        }
      })
      nonDuplicateNodes.length > 0 &&
        nonDuplicateNodes.forEach((node) => {
          if (node.data.internal.hasWarning && node.data.internal.hasWarning.state && node.data.internal.hasWarning.tooltip.props.children.startsWith("This node shares the same ID")) {
            node.data.internal.hasWarning = { state: false }
            setNodes((nds) =>
              nds.map((n) => {
                if (n.id === node.id) {
                  n.data.internal = node.data.internal
                }
                return n
              })
            )
          }
        })
    } else {
      // Remove warnings if no duplicates are found
      nodes.forEach((node) => {
        if (node.data.internal.hasWarning && node.data.internal.hasWarning.state && node.data.internal.hasWarning.tooltip.props.children.startsWith("This node shares the same ID")) {
          node.data.internal.hasWarning = { state: false }
          setNodes((nds) =>
            nds.map((n) => {
              if (n.id === node.id) {
                n.data.internal = node.data.internal
              }
              return n
            })
          )
        }
      })
    }
  }

  // when isResults is changed, we set the progressBar to completed state
  useEffect(() => {
    if (isResults) {
      setProgress({
        now: 100,
        currentLabel: "Done!"
      })
    }
  }, [isResults])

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

  // executed when the nodes array and edges array are changed
  useEffect(() => {
    setTreeData(createTreeFromNodes())
  }, [nodes, edges])

  // execute this when groupNodeId change. I put it in useEffect because it assures groupNodeId is updated
  useEffect(() => {
    if (groupNodeId.id == "MAIN") {
      setWorkflowType("fl")
      hideNodesbut(groupNodeId.id)
    } else {
      setWorkflowType("flNetwork")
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
        // the former SHAP / Holdout Test nodes of older scenes become Post-training options
        const { scene: newScene, postTraining: scenePostTraining, migrated, warnings } = migrateScene(loadedScene, false)
        setPostTraining(scenePostTraining)
        if (migrated) toast.info("The SHAP / Holdout Test nodes of this scene were moved to the Post-training options (top right). Save the scene to keep this change.")
        warnings.forEach((warning) => toast.warn(warning))
        Object.values(newScene.nodes).forEach((node) => {
          // the boxes stay locked; the other nodes are draggable (older scenes saved draggable: false
          // when the results pane was open, which made a node drag pan the whole canvas)
          node.draggable = !node.id.startsWith("box-")
          delete node.dragging
          if (!node.id.includes("opt")) {
            let subworkflowType = node.data.internal.subflowId != "MAIN" ? "flNetwork" : "fl"
            let setupParams = deepCopy(staticNodesParams[subworkflowType][node.data.internal.type])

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
    const postTrainingErrors = validatePostTraining(postTraining, false)
    if (postTrainingErrors.length) {
      postTrainingErrors.forEach((error) => toast.error(error))
      return
    }
    // an XGBoost model linked to several FL Strategy nodes would run the same experiment several times
    // (e.g. the model was switched to XGBoost after being linked)
    const xgbModelsWithSeveralStrategies = nodes.filter(
      (node) =>
        node.type === "flModelNode" &&
        String(node.data?.internal?.settings?.modelType || "nn").toLowerCase() === "xgboost" &&
        edges.filter((edge) => edge.source === node.id && nodes.find((target) => target.id === edge.target)?.type === "flStrategyNode").length > 1
    )
    if (xgbModelsWithSeveralStrategies.length) {
      xgbModelsWithSeveralStrategies.forEach((node) =>
        toast.error(`The XGBoost model "${node.data.internal.name}" is linked to several FL Strategy nodes. Keep only one: XGBoost ignores the aggregation algorithm.`)
      )
      return
    }
    setRunModal(true)

    if (reactFlowInstance) {
      getFlSettings(nodes)
    }
  }, [reactFlowInstance, MLType, nodes, edges, intersections, configPath, postTraining])

  // The scene is stored as metadata.json inside the .fl zip.
  // The write is awaited so the zip is not repacked before it finishes (that left empty files in the scene)
  const writeSceneMetadata = (folder, flow) => fs.promises.writeFile(Path.join(folder, "metadata.json"), JSON.stringify(flow, null, 2))

  /**
   * save the workflow in the .fl scene file: in place for an opened (or already saved) scene, as a new scene otherwise
   */
  const onSave = useCallback(
    async (sceneName) => {
      if (!reactFlowInstance) return
      const flow = deepCopy(reactFlowInstance.toObject())
      flow.MLType = MLType
      flow.nodes.forEach((node) => {
        node.data.setupParam = null
        // interaction state of the canvas, restored when the scene is loaded
        delete node.draggable
        delete node.dragging
        delete node.selected
      })
      flow.intersections = intersections
      flow.postTraining = postTraining

      try {
        if (scenePath) {
          // modifyZipFileSync shows its own error and returns null when it fails
          const saved = await modifyZipFileSync(scenePath, async (folder) => {
            await writeSceneMetadata(folder, flow)
            return true
          })
          if (saved) toast.success("Scene has been saved successfully")
        } else {
          const name = (sceneName || "").trim()
          // the zip helpers split paths on ".", so the name must not contain one
          if (!name || /[.\\/]/.test(name)) {
            toast.error("The scene name must not be empty or contain '.', '/' or '\\'")
            return
          }
          const scenesFolder = Path.join(globalData["ROOT"].path, "EXPERIMENTS", "FL", "Sceans")
          const newScenePath = Path.join(scenesFolder, name + ".fl")
          if (fs.existsSync(newScenePath) && !confirm(`A scene named "${name}" already exists. Overwrite it?`)) return

          await fs.promises.mkdir(scenesFolder, { recursive: true })
          await createZipFileSync(newScenePath, (folder) => writeSceneMetadata(folder, flow))
          // the next saves of this page go to this file, and it must not be loaded back over the canvas
          sceneLoaded.current = true
          setSavedScenePath(newScenePath)
          openSaveModal(false)
          MEDDataObject.updateWorkspaceDataObject()
          toast.success("Scene has been saved successfully")
        }
      } catch (error) {
        console.error("Failed to save the scene:", error)
        toast.error("The scene could not be saved")
      }
    },
    [reactFlowInstance, MLType, intersections, scenePath, globalData, postTraining]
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
      setPostTraining(defaultPostTraining(false))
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
    console.log("tree", tree)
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

  const runFlPipeline = (flConfig, dbConfigfile) => {
    let JSONToSend = {
      flConfig: flConfig,
      dbConfigfile: dbConfigfile,
      // the final model of each configuration is saved there as a .medflmodel file
      modelsFolder: Path.join(globalData["ROOT"].path, EXPERIMENTS, "FL", "Models"),
      sceneName: scenePath ? Path.basename(scenePath, ".fl") : ""
    }

    setIsProgressUpdating(true)
    setIsUpdating(true)
    if (isUpdating) {
      console.log("")
    }
    requestBackend(
      // Send the request
      port,
      "/medfl/run-pipeline/" + pageId,
      JSONToSend,
      async (jsonResponse) => {
        if (jsonResponse.error) {
          if (typeof jsonResponse.error == "string") {
            jsonResponse.error = JSON.parse(jsonResponse.error)
          }
          setError(jsonResponse.error)
        } else {
          setIsUpdating(false) // Set the isUpdating to false
          console.log("jsonResponse", jsonResponse)
          toast.success(jsonResponse["stringFromBackend"])
          updateFlowResults(jsonResponse)

          // show the saved models in the workspace, and tell when one could not be saved (the run itself succeeded)
          const savedModels = (jsonResponse.data || []).map((result) => result?.saved_model).filter(Boolean)
          if (savedModels.some((model) => model.path)) MEDDataObject.updateWorkspaceDataObject()
          savedModels.filter((model) => model.error).forEach((model) => toast.warn("The final model could not be saved: " + model.error))
          const configResults = jsonResponse.data || []
          configResults.forEach((result, index) => {
            if (result?.holdout_results?.error) toast.warn(`Holdout test of configuration ${index + 1} failed: ${result.holdout_results.error}`)
          })
          // save the results on a file
          if (flConfig[0]?.flSaveModelNode?.fileName) {
            try {
              let path = Path.join(globalData["ROOT"].path, EXPERIMENTS)

              MEDDataObject.createFolderFromPath(path + "/FL")
              MEDDataObject.createFolderFromPath(path + "/FL/Results")

              // do custom actions in the folder while it is unzipped
              await MEDDataObject.writeFileSync(jsonResponse["data"], path + "/FL/Results", flConfig[0]?.flSaveModelNode?.fileName, "json")
              await MEDDataObject.writeFileSync({ data: jsonResponse["data"], configs: flConfig, date: Date.now() }, path + "/FL/Results", flConfig[0]?.flSaveModelNode?.fileName, "medflres")

              toast.success("Experiment results saved successfuly ")
            } catch {
              toast.error("Something went wrong ")
            }
          }

          if (flConfig[0]?.flMergeresultsNode?.files) {
            let resultsFiles = flConfig[0]?.flMergeresultsNode?.files

            const readData = async (index, data) => {
              let resData = data
              if (index === resultsFiles.length) {
                return resData
              } else {
                try {
                  const fileData = await loadFileFromPathSync(resultsFiles[index].path)
                  return readData(index + 1, [...resData, fileData])
                } catch (error) {
                  console.error("Error loading file:", error)
                  return resData
                }
              }
            }

            readData(0, []).then(async (readData) => {
              let resultFileData = { data: jsonResponse["data"], configs: flConfig, date: Date.now() }

              readData.map((data) => {
                resultFileData = {
                  ...resultFileData,
                  data: resultFileData.data.concat(data.data),
                  configs: resultFileData.configs.concat(data.configs)
                }
              })
              try {
                let path = Path.join(globalData["ROOT"].path, EXPERIMENTS)

                MEDDataObject.createFolderFromPath(path + "/FL")
                MEDDataObject.createFolderFromPath(path + "/FL/Results")

                // do custom actions in the folder while it is unzipped
                await MEDDataObject.writeFileSync(resultFileData["data"], path + "/FL/Results", fileName, "json")
                await MEDDataObject.writeFileSync(resultFileData, path + "/FL/Results", fileName, "medflres")

                toast.success("Experiment results saved successfuly ")
              } catch {
                toast.error("Something went wrong ")
              }
            })
          }
          setAllresults([...allConfigResults, jsonResponse])
          setRunModal(false)
          setTimeout(() => {
            setIsProgressUpdating(false)
          }, 2000)
        }
      },
      function (error) {
        setIsUpdating(false)
        setProgress({ now: 0, currentLabel: "Message sending failed ❌" })
        toast.error("Sending failed", error)
        console.log(error)
      }
    )
  }

  const createDBfile = (file) => {
    setDBConfig(file.path)
  }

  const setDBConfig = (filePath) => {
    let JSONToSend = { path: filePath }

    setIsProgressUpdating(true)
    setIsUpdating(true)

    requestBackend(
      // Send the request
      port,
      "/medfl/config-db/" + pageId,
      JSONToSend,
      (jsonResponse) => {
        if (jsonResponse.error) {
          if (typeof jsonResponse.error == "string") {
            jsonResponse.error = JSON.parse(jsonResponse.error)
          }
          setError(jsonResponse.error)
        } else {
          setIsUpdating(false) // Set the isUpdating to false
          console.log("jsonResponse", jsonResponse)
          setProgress({ now: 100, currentLabel: "Ceating the db config" }) // Set the progress value to 100 and show the message that the backend received from the frontend
          toast.success(jsonResponse["stringFromBackend"])
          setRunModal(false)
          setTimeout(() => {
            setIsProgressUpdating(false)
          }, 2000)
        }
      },
      function (error) {
        setIsUpdating(false)
        setProgress({ now: 0, currentLabel: "Message sending failed ❌" })
        toast.error("Sending failed", error)
        console.log(error)
      }
    )
  }

  // optimise hyperparameters
  const runFlOptimisation = (flConfig, dbConfigfile) => {
    let optim_params
    const optimNode = flConfig[0]["flOptimizeNode"]
    // the node shows Grid Search until the user changes it, but saves the type only on change
    const optimType = optimNode["optimisation Type"] || "gridSearch"

    // all the fields used below are required: stop before running if one is empty
    const isEmpty = (value) => value === undefined || value === null || String(value).trim() === "" || (Array.isArray(value) && value.length === 0)
    const missing = []
    const optunaRanges = ["Number of layers", "Hidden layers size", "Number of epochs", "Learning rate"]
    const requiredFields = optimType === "optunaCentral" ? ["Optimiser", "Number of trials", "optimisation direction"] : ["Metric", "Hidden dimentions", "Learning rate", "Max epochs"]
    if (optimType === "optunaCentral") {
      optunaRanges.forEach((range) => {
        const bounds = ["Min", "Max"].filter((bound) => isEmpty(optimNode[range]?.[bound]))
        if (bounds.length > 0) missing.push(`${range} (${bounds.join(", ")})`)
      })
    }
    requiredFields.forEach((field) => {
      if (isEmpty(optimNode[field])) missing.push(field)
    })
    if (missing.length > 0) {
      toast.error(`Fill these Optimize node fields: ${missing.join(" · ")}`)
      return
    }

    switch (optimType) {
      case "optunaCentral":
        optim_params = {
          num_layers: { low: flConfig[0]["flOptimizeNode"]["Number of layers"]["Min"], high: flConfig[0]["flOptimizeNode"]["Number of layers"]["Max"] },
          hidden_size: { low: flConfig[0]["flOptimizeNode"]["Hidden layers size"]["Min"], high: flConfig[0]["flOptimizeNode"]["Hidden layers size"]["Max"] },
          num_epochs: { low: flConfig[0]["flOptimizeNode"]["Number of epochs"]["Min"], high: flConfig[0]["flOptimizeNode"]["Number of epochs"]["Max"] },
          learning_rate: { low: flConfig[0]["flOptimizeNode"]["Learning rate"]["Min"], high: flConfig[0]["flOptimizeNode"]["Learning rate"]["Max"], log: true },
          optimizer: flConfig[0]["flOptimizeNode"]["Optimiser"],
          n_trials: flConfig[0]["flOptimizeNode"]["Number of trials"],
          batch_size: { low: 8, high: 256 }
        }
        break

      case "gridSearch":
        optim_params = {
          hidden_dim: flConfig[0]["flOptimizeNode"]["Hidden dimentions"].split(",").map(Number),
          lr: flConfig[0]["flOptimizeNode"]["Learning rate"].split(",").map(Number),
          pos_weight: [5],
          max_epochs: flConfig[0]["flOptimizeNode"]["Max epochs"].split(",").map(Number)
        }
        break

      default:
        break
    }

    console.log("this is is the optim params", optim_params)

    let JSONToSend = {
      flConfig: {
        dataset: flConfig[0]["masterDatasetNode"]["path"],
        target: flConfig[0]["masterDatasetNode"]["target"],
        param_grid: optim_params,
        metric: flConfig[0]["flOptimizeNode"]["Metric"],
        direction: flConfig[0]["flOptimizeNode"]["optimisation direction"],
        type: optimType
      },
      dbConfigfile: dbConfigfile
    }

    setIsProgressUpdating(true)
    setIsUpdating(true)
    if (isUpdating) {
      console.log("")
    }
    requestBackend(
      // Send the request
      port,
      "/medfl/param-optim/" + pageId,
      JSONToSend,
      (jsonResponse) => {
        if (jsonResponse.error) {
          if (typeof jsonResponse.error == "string") {
            jsonResponse.error = JSON.parse(jsonResponse.error)
          }
          setError(jsonResponse.error)
        } else {
          setIsUpdating(false) // Set the isUpdating to false
          console.log("jsonResponse", jsonResponse)
          toast.success(jsonResponse["stringFromBackend"])
          setOptimResults(jsonResponse)
          setRunModal(false)
          setTimeout(() => {
            setIsProgressUpdating(false)
          }, 2000)
        }
      },
      function (error) {
        setIsUpdating(false)
        setProgress({ now: 0, currentLabel: "Message sending failed ❌" })
        toast.error("Sending failed", error)
        console.log(error)
      }
    )
  }

  useEffect(() => {
    console.log(allConfigResults)
  }, [allConfigResults.length])

  return (
    <>
      {/* DB config modal */}
      <DBCOnfigFileModal
        show={showDBconfigModal}
        onHide={() => setDBModal(false)}
        setFile={setConfigFile}
        configFile={flConfigFile}
        onConfirm={() => {
          createDBfile(flConfigFile)
        }}
      />
      <Modal show={isSaveModal} onHide={() => openSaveModal(false)} centered>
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
      {/* set the fl config file  */}

      {/* <FlConfigModal
        show={showConfigModal}
        onHide={() => {
          setconfigModal(false)
        }}
      /> */}
      <OptimResultsModal
        show={optimResults}
        onHide={() => {
          updatePipelineConfigs
          setOptimResults(null)
        }}
        results={optimResults ? optimResults : {}}
        title={optimType == "gridSearch" ? "GRID Search optimisation results" : "Optuna central optimization"}
      />

      {/* RUN the fl pipeline modal  */}
      <RunPipelineModal
        show={showRunModal}
        onHide={() => {
          console.log(nodes)
          setRunModal(false)
        }}
        configs={getConfigs(treeData, 0)}
        nodes={nodes}
        postTraining={postTraining}
        onRun={(flConfig, mode) => {
          // updatePipelineConfigs(ALL_CONFIGS)
          updatePipelineConfigs(flConfig)

          setRunModal(false)

          if (mode == "run") {
            // runFlPipeline(ALL_CONFIGS, flConfigFile?.path)
            runFlPipeline(flConfig, flConfigFile?.path)
          } else {
            setOptimType(flConfig[0]["flOptimizeNode"]["optimisation Type"] || "gridSearch")
            runFlOptimisation(flConfig, flConfigFile?.path)
          }
        }}
      />
      <FlWorflowBase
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
          <Button onClick={() => setDBModal(true)} label="Select a DB file" icon="pi pi-cog" severity="primary" outlined badge={flConfigFile?.path == "" ? "!" : ""} badgeClassName="p-badge-warning" />
        }
        // reprensents the visual over the workflow
        uiTopRight={
          <>
            {workflowType == "fl" && (
              <div className="d-flex gap-2 align-items-center">
                <PostTrainingPanel value={postTraining} onChange={setPostTraining} />
                <BtnDiv
                  buttonsList={[
                    { type: "run", onClick: onRun, disabled: !canRun },
                    { type: "clear", onClick: onClear },
                    {
                      type: "save",
                      onClick: () => {
                        scenePath ? onSave() : openSaveModal(true)
                      }
                    },
                    { type: "load", onClick: onLoad }
                  ]}
                />
              </div>
            )}
          </>
        }
        uiTopCenter={
          <>
            {workflowType == "flNetwork" && (
              <>
                <div>
                  {groupNodeId.id != "fl" && (
                    <div className="subFlow-title">
                      Network name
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
            {workflowType == "fl" && (
              <>
                <div>
                  <div className="subFlow-title d-flex gap-2 align-items-center">
                    Simulation
                    <FaLaptop size={22} />
                  </div>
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

export default MedflWorkflow
