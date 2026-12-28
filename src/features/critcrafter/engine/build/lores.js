// Lores by name. Any name is a Lore; one that is already known, by the character or in the published backgrounds, is that one,
// whatever its capitals.
import { isLore, loreId } from '../text/labels.js'

/** The skill id of a typed or picked Lore ("warfare lore" -> "lore:Warfare"). */
export function loreNamed(build, level, name) {
  const id = loreId(name.replace(/^lore:/, ''))
  const key = id.toLowerCase()
  const has = (list) => list.find((x) => x.toLowerCase() === key)
  return has(build.book.lores) || has(Object.keys(build.at(level).skills).filter(isLore)) || id
}
