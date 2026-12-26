// Small things the Library keeps in localStorage.
const FOLDERS = 'critcrafter-folders'
const SAMPLES = 'critcrafter-samples'

/** Folders made with "New folder" that hold no character: a character's own folder is kept with it. */
export function storedFolders() {
  try { const names = JSON.parse(localStorage.getItem(FOLDERS)); return Array.isArray(names) ? names.filter((n) => typeof n === 'string') : [] } catch { return [] }
}
export function storeFolders(names) { try { localStorage.setItem(FOLDERS, JSON.stringify(names)) } catch { /* only empty folders are lost */ } }

/**
 * Two toy characters for the browser tests of signing in (e2e/critcrafter-editor), until a signed-out browser lists its cloud
 * characters (#753): on a dev server only, and only when the test asks for them.
 */
export function devSamples() {
  if (!import.meta.env?.DEV || !globalThis.localStorage?.getItem(SAMPLES)) return []
  return [
    { id: '00000000-0000-4000-8000-000000000100', name: 'Ysolde Vane', cls: 'Wizard', level: 5, ancestry: 'Human', heritage: 'Versatile Human', where: 'cloud', preset: 'import', shareKey: '7f41c09e' },
    { id: '00000000-0000-4000-8000-000000000102', name: 'Pip Thistledown', cls: 'Wizard', level: 5, ancestry: 'Human', heritage: 'Versatile Human', preset: 'levelup' },
  ]
}
