import { randomUUID } from "crypto"
import fs from "fs"
import path from "path"
import { confirmDialog } from "primereact/confirmdialog"
import { toast } from "react-toastify"
import { insertMEDDataObjectIfNotExists } from "../../../mongoDB/mongoDBUtils"
import { MEDDataObject } from "../../../workspace/NewMedDataObject"

const untouchableIDs = ["ROOT", "DATA", "EXPERIMENTS"]

/**
 * This function reorders the array of folders and files so that the folders are first and the files are last.
 * @param {Array} array - The array of folders and files
 * @param {Object} dataContextObject - The data context object
 * @returns {Array} - The reordered array of folders and files
 */
function reorderArrayOfFoldersAndFiles(array, dataContextObject, showHiddenFiles) {
  let folders = []
  let files = []
  array.forEach((item) => {
    if (dataContextObject[item] !== undefined) {
      if (!dataContextObject[item].name.startsWith(".") || showHiddenFiles) {
        if (dataContextObject[item].type == "directory") {
          folders.push(item)
        } else {
          files.push(item)
        }
      }
    }
  })
  return folders.concat(files)
}

/**
 * This function converts the data context object to a tree object that can be used by the directory tree component.
 * @param {Object} data - The data context object
 * @param {boolean} showHiddenFiles - Whether to include hidden files in the tree
 * @returns {Object} - The tree object
 */
export function fromJSONtoTree(data, showHiddenFiles) {
  let tree = {}
  const namesYouCantRename = ["DATA", "EXPERIMENTS", "ROOT"] // These names cannot be renamed
  Object.keys(data).forEach((key) => {
    let element = data[key]
    if (showHiddenFiles || (element.name != ".ipynb_checkpoints" && element.name != ".DS_Store")) {
      let ableToRename = !namesYouCantRename.includes(element.name)
      let isRoot = element.parentID == null
      tree[element.id] = {
        index: element.id,
        canMove: ableToRename && !isRoot,
        isFolder: element.type === "directory",
        children: element.childrenIDs ? reorderArrayOfFoldersAndFiles(element.childrenIDs, data, showHiddenFiles) : [],
        data: element.name,
        canRename: ableToRename && !isRoot,
        type: element.type,
        inWorkspace: element.inWorkspace,
        path: element.path ? element.path : null,
        isLocked: element.isLocked,
        usedIn: element.usedIn,
      }
    }
  })
  return tree
}

/**
 * @description This function renames a `MedDataObject` in the workspace.
 * @param {Dict} globalData - The global data
 * @param {String} workspacePath - The workspace path
 * @param {Object} item - The item linked to a `MedDataObject` to rename
 * @param {string} newName - The new name of the `MedDataObject`
 * @returns {void}
 * @note - This function is called when the user renames a file or folder in the directory tree, either by F2 or by right-clicking and selecting "Rename".
 */
export function rename(globalData, workspacePath, item, newName) {
  if (newName == "") {
    toast.error("Error: Name cannot be empty")
    return
  }
  // Check if the name keeps the original extension
  if (globalData[item.index].type != "directory") {
    const newNameParts = newName.split(".")
    if (globalData[item.index].type != newNameParts[newNameParts.length - 1]) {
      toast.error("Invalid Name")
      return
    }
  }
  // Check if the new name is different from the original
  if (item.data == newName) {
    toast.warning("Warning: Name is the same as before")
    return
  }
  // Check if the name is not DATA or EXPERIMENTS
  if (untouchableIDs.includes(newName)) {
    toast.error("Error: This name is reserved and cannot be used")
    return
  }
  // Check if we are not trying to change DATA or EXPERIMENTS
  if (untouchableIDs.includes(item.data)) {
    toast.error("Error: This name cannot be changed")
    return
  }
  MEDDataObject.rename(globalData, item.index, newName, workspacePath)
}

/**
 * Copies a file on disk, in the same folder, with "_copy" added to its name (name_copy.ext, then name_copy_2.ext, ...).
 * The workspace is then rescanned, which registers the new file in the database like any file added to the workspace.
 * @param {Object} globalData - The global data
 * @param {string} id - The ID of the `MEDDataObject` to copy
 * @note - Files only. The copy is made from the file on disk: changes made in the app and not synced are not in the copy.
 */
export function makeACopy(globalData, id) {
  const object = globalData[id]
  const sourcePath = object?.path
  if (!sourcePath || !fs.existsSync(sourcePath)) {
    toast.error("Error: The file is not saved locally. Sync it first.")
    return
  }
  if (fs.lstatSync(sourcePath).isDirectory()) {
    toast.error("Error: Only files can be copied")
    return
  }
  const folder = path.dirname(sourcePath)
  const extension = path.extname(sourcePath)
  const baseName = path.basename(sourcePath, extension)
  let copyName = `${baseName}_copy${extension}`
  let counter = 2
  while (fs.existsSync(path.join(folder, copyName))) {
    copyName = `${baseName}_copy_${counter}${extension}`
    counter++
  }
  try {
    // COPYFILE_EXCL: never overwrite an existing file
    fs.copyFileSync(sourcePath, path.join(folder, copyName), fs.constants.COPYFILE_EXCL)
  } catch (error) {
    console.error("Failed to copy the file:", error)
    toast.error("Error: Could not copy the file")
    return
  }
  MEDDataObject.updateWorkspaceDataObject()
  toast.success(`Copied as ${copyName}`)
}

/**
 * @description This function pastes a `MedDataObject` in the workspace.
 * @param {Dict} globalData - The global data
 * @param {string} copiedObjectId - The ID of the `MedDataObject` to paste
 * @param {string} placeToCopyId - The ID of the place to copy `MedDataObject`
 * @returns {void}
 * @note - This function is called when the user pastes a file or folder in the directory tree, either by pressing Ctrl+V or by right-clicking and selecting "Paste".
 */
export function onPaste(globalData, copiedObjectId, placeToCopyId) {
  let copiedObject = globalData[copiedObjectId]
  let placeToCopy = globalData[placeToCopyId]
  // We can't copy an object into a file
  if (placeToCopy.type != "directory") {
    let parentID = placeToCopy.parentID
    placeToCopy = globalData[parentID]
  }
  MEDDataObject.copyMedDataObject(globalData, copiedObject, placeToCopy)
}

/**
 * This function deletes a list of `MEDDataObject` in the workspace.
 * @param {[string]} items - The list `MEDDataObject` to delete
 * @param {Int} index The index of the item to delete
 * @returns {void}
 * @note - This function is called when the user deletes files or folders in the directory tree, either by pressing the delete key or by right-clicking and selecting "Delete".
 */
export async function onDeleteSequentially(globalData, workspacePath, setIsDialogShowing, items, index = 0) {
  MEDDataObject.updateWorkspaceDataObject() // Update the workspace data object before deleting
  MEDDataObject.verifyLockedObjects(globalData) // Verify if the locked objects and unlock them if they are not linked to any other object
  const id = items[index]
  // check if the item is locked
  if (globalData[id] && globalData[id].isLocked) {
    let notebookName = globalData[id].usedIn ? globalData[globalData[id].usedIn].name : "a generated notebook"
    confirmDialog({
      message: `${globalData[id].name} is linked to ${notebookName}, deleting it will break the notebook. Are you sure you want to delete it?`,
      header: "Delete Confirmation",
      icon: "pi pi-info-circle",
      closable: false,
      accept: async () => {
        await MEDDataObject.deleteObjectAndChildren(globalData, id, workspacePath)
        toast.success(`Deleted ${globalData[id].name}`)
        setIsDialogShowing(false)
      },
      reject: () => {
        setIsDialogShowing(false)
      }
    })
    MEDDataObject.updateWorkspaceDataObject() // Update the workspace data object
    return
  }
  if (index >= items.length || !globalData[id]) {
    return // All items have been processed
  }
  if (untouchableIDs.includes(id)) {
    toast.warning(`Cannot delete this element ${globalData[id].name}`)
    onDeleteSequentially(globalData, workspacePath, setIsDialogShowing, items, index + 1) // Move to the next item
  } else {
    setIsDialogShowing(true)
    confirmDialog({
      message: `Are you sure you want to delete ${globalData[id].name}?`,
      header: "Delete Confirmation",
      icon: "pi pi-info-circle",
      closable: false,
      accept: async () => {
        const name = globalData[id].name
        await MEDDataObject.deleteObjectAndChildren(globalData, id, workspacePath)
        toast.success(`Deleted ${name}`)
        setIsDialogShowing(false)
        setTimeout(() => {
          onDeleteSequentially(globalData, workspacePath, setIsDialogShowing, items, index + 1) // Move to the next item
        }, 1000)
      },
      reject: () => {
        setIsDialogShowing(false)
        setTimeout(() => {
          onDeleteSequentially(globalData, workspacePath, setIsDialogShowing, items, index + 1) // Move to the next item
        }, 1000)
      }
    })
  }
}

/**
 * @description This function creates a new folder in the workspace with the name "New Folder" and the parent folder being the selected folder.
 * The button that triggers this function is only visible if the accordion is not collapsed.
 * @param {Dict} globalData - The global data
 * @param {Array} selectedItems - The array of selected items in the directory tree
 * @returns {void}
 */
export async function createFolder(globalData, selectedItems, workspacePath) {
  if (selectedItems && selectedItems.length > 0) {
    const item = globalData[selectedItems[0]]
    let parentID = null
    // Check if the selected item is a directory or a file
    if (item.type == "directory") {
      parentID = item.id
    } else if (item.parentID) {
      parentID = item.parentID
    } else {
      toast.warning("Selected item is not a directory and has no parent. Setting parent to ROOT.")
      parentID = "ROOT"
    }
    // Check if the selected item is in the workspace and has a valid path
    let currentPath = null
    if (!item.inWorkspace || !item.path) {
      toast.warning("Selected item is not in the workspace or has no path. Setting parent to ROOT.")
      parentID = "ROOT"
      currentPath = workspacePath
    } else {
      currentPath = item.path
    }
    const medObject = new MEDDataObject({
      id: randomUUID(),
      name: MEDDataObject.getNewNameForType(globalData, "directory", parentID),
      type: "directory",
      parentID: parentID,
      childrenIDs: [],
      inWorkspace: true
    })
    medObject.path = path.join(currentPath, medObject.name)
    await insertMEDDataObjectIfNotExists(medObject)
    MEDDataObject.updateWorkspaceDataObject()

    // Check if the folder already exists
    if (!fs.existsSync(medObject.path)) {
      fs.mkdir(medObject.path, { recursive: true }, (err) => {
        if (err) {
          console.error(err)
          return
        }
        console.log("Folder created successfully!")
      })
    }
  } else {
    toast.warning("Please select a directory")
  }
}

/**
 * This function handles the drop of an item in the directory tree.
 * @param {Array} items - The array of items to drop
 * @param {Object} target - The target object
 * @returns {void}
 * @note - This function is called when the user drops an item in the directory tree.
 */
export const onDrop = async (items, target, tree, globalData, workspacePath) => {
  console.log("HERE", items, target)

  const currentItems = tree.treeEnvironmentContext.items
  for (const item of items) {
    const parent = Object.values(currentItems).find((potentialParent) => potentialParent.children?.includes(item.index))

    if (!parent) {
      throw Error(`Could not find parent of item "${item.index}"`)
    }

    if (!parent.children) {
      throw Error(`Parent "${parent.index}" of item "${item.index}" did not have any children`)
    }

    if (target.targetType === "item" || target.targetType === "root") {
      if (target.targetItem === parent.index) {
        console.log("Trying to drop inside itself")
        // NO Operation
      } else {
        let dataObject = globalData[item.index]
        console.log("dataobject", dataObject)
        await MEDDataObject.move(globalData, item.index, target.targetItem, workspacePath)
        // MedDataObject.move(dataObject, globalData[target.targetItem], globalData, setGlobalData)
      }
    } else {
      if (target.parentItem === item.index) {
        // Trying to drop inside itself
        console.log("Trying to drop inside itself")
        return
      }
      let dataObject = globalData[item.index]
      console.log("dataobject", dataObject)
      // if (target.parentItem === dataObject.parentID) {
      //   // NO Operation
      // } else {
      await MEDDataObject.move(globalData, item.index, target.targetItem, workspacePath)
      // await MEDDataObject.updateWorkspaceDataObject()
      // }
    }
  }
}

/**
 * Function to evaluate if the target of an event is a child of a given id
 * @param {Object} event - The event
 * @param {string} id - The id of the parent
 * @returns {boolean} - True if the target is a child of the given id, false otherwise
 */
export function evaluateIfTargetIsAChild(event, id) {
  let target = event.target
  let parent = target.parentElement
  let isChild = false
  while (parent !== null) {
    if (parent.id === id) {
      isChild = true
      break
    }
    parent = parent.parentElement
  }
  return isChild
}
