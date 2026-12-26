// { type: 'chooseForItem', uid, flag, value }: answer a choice an item asks for (a helm's skill). A null value takes it back.
import { handle } from '../gear/loadout.js'
import { omit } from '../omit.js'

export default function chooseForItem(character, { uid, flag, value }, view) {
  const found = handle(character, view, uid)
  const choice = view.itemChoices(uid).find((c) => c.flag === flag)
  if (!found || !choice || choice.value === value) return { character }
  const option = choice.options.find((o) => o.value === value)
  if (value !== null && !option) return { character }
  const { load, name } = found
  const others = omit(character.inventory.items.find((it) => it.uid === uid).selections || {}, flag)
  load.keep(uid, { selections: value === null ? others : { ...others, [flag]: value } })
  return load.done(option ? `Chose ${option.label} for ${name}` : `Cleared a choice of ${name}`)
}
