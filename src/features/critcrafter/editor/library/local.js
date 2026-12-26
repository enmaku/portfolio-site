// Small things the Library keeps in localStorage.
const FOLDERS = 'critcrafter-folders'
const CLOUD = 'critcrafter-cloud-rows'

/** Folders made with "New folder" that hold no character: a character's own folder is kept with it. */
export function storedFolders() {
  try { const names = JSON.parse(localStorage.getItem(FOLDERS)); return Array.isArray(names) ? names.filter((n) => typeof n === 'string') : [] } catch { return [] }
}
export function storeFolders(names) { try { localStorage.setItem(FOLDERS, JSON.stringify(names)) } catch { /* only empty folders are lost */ } }

/** The rows of the cloud characters as last listed, so they can be shown signed out (#753): { uid, rows }. Only what a row says. */
export function storedCloudRows() {
  try {
    const { uid, rows } = JSON.parse(localStorage.getItem(CLOUD))
    if (typeof uid === 'string' && Array.isArray(rows)) return { uid, rows }
  } catch { /* none */ }
  return { uid: '', rows: [] }
}
export function storeCloudRows(uid, rows) { try { localStorage.setItem(CLOUD, JSON.stringify({ uid, rows })) } catch { /* signed out, they aren't listed */ } }
