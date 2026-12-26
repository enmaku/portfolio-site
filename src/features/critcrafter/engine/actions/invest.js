// { type: 'invest', uid, on }: invest an item with the invested trait, or stop. Investing wears what is worn and takes it out of its container.
import { handle } from '../gear/loadout.js'

export default function invest(character, { uid, on }, view) {
  const found = handle(character, view, uid)
  if (!found?.item.investable || on === found.item.invested) return { character }
  const { load, item, name } = found
  load.keep(uid, on ? { invested: true, in: null, ...(item.wearable ? { worn: true } : {}) } : { invested: false })
  return load.done(`${on ? 'Invested' : 'Uninvested'} ${name}`)
}
