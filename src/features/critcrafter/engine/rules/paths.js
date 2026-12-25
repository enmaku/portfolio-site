// Dotted paths into the actor data ("system.saves.will.rank"). A Lore's id holds no dots, so it is one step.
export function getPath(root, path) {
  let v = root
  for (const k of path.split('.')) { if (v === null || v === undefined) return undefined; v = v[k] }
  return v
}
export function setPath(root, path, value) {
  const keys = path.split('.')
  let v = root
  for (const k of keys.slice(0, -1)) v = v[k] !== null && typeof v[k] === 'object' ? v[k] : (v[k] = {})
  v[keys[keys.length - 1]] = value
}
