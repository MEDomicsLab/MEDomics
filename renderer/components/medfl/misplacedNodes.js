/**
 * Detects the nodes placed outside the box of their section (setupParam.section) so they get the "misplaced"
 * class (red outline, see .misplaced in reactFlow.css). It is only a visual warning: it does not block the run.
 */

// section of a node (see medflNodesParams / medflrwNodesParams) -> name of its box
const SECTION_BOX_NAMES = {
  initialization: "initialization",
  train: "training",
  network: "fl networks"
}

const MISPLACED_CLASS = "misplaced"

/**
 * @param {Object} node node to check (its setupParam must be set)
 * @param {Array} nodes all the nodes of the scene (to find the box)
 * @returns {boolean} true if the node is not fully inside the box of its section
 */
export const isMisplaced = (node, nodes) => {
  const section = node?.data?.setupParam?.section
  if (!section || node.id.startsWith("box-")) return false
  // nodes inside a group (subflow) are not placed in the main boxes
  if (node.data.internal?.subflowId && node.data.internal.subflowId !== "MAIN") return false
  const boxName = SECTION_BOX_NAMES[section.toLowerCase()] || section.toLowerCase()
  const box = nodes.find((n) => n.id.startsWith("box-") && String(n.name || n.data?.internal?.name || "").toLowerCase() === boxName)
  if (!box) return false

  const boxWidth = box.width ?? box.data?.size?.width ?? 0
  const boxHeight = box.height ?? box.data?.size?.height ?? 0
  const { x, y } = node.position
  return x < box.position.x || y < box.position.y || x + (node.width || 0) > box.position.x + boxWidth || y + (node.height || 0) > box.position.y + boxHeight
}

/**
 * @param {Array} nodes all the nodes of the scene
 * @param {Array} [ids] only check these nodes (all of them if not given)
 * @returns {Array} the nodes with an updated data.className; unchanged nodes keep their reference
 */
export const markMisplacedNodes = (nodes, ids = null) =>
  nodes.map((node) => {
    if (ids && !ids.includes(node.id)) return node
    const wanted = isMisplaced(node, nodes) ? MISPLACED_CLASS : ""
    if ((node.data?.className || "") === wanted) return node
    return { ...node, data: { ...node.data, className: wanted } }
  })
