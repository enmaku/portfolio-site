// { type: 'setNickname', uid, nickname }: a label shown in place of the item's name; blank, or the name itself, clears it.
import { withItems } from '../gear/inventory.js'
import { handle } from '../gear/loadout.js'

export default function setNickname(character, { uid, nickname }, view) {
  const found = handle(character, view, uid)
  if (!found) return { character }
  const { name } = found.item
  const next = (nickname || '').trim() === name ? '' : (nickname || '').trim()
  if (next === (found.item.nickname || '')) return { character }
  const items = character.inventory.items.map(({ nickname: was, ...it }) => (it.uid === uid ? { ...it, ...(next ? { nickname: next } : {}) } : { ...it, ...(was ? { nickname: was } : {}) }))
  return { character: withItems(character, items), label: next ? `Nicknamed ${name} "${next}"` : `Cleared the nickname on ${name}` }
}
