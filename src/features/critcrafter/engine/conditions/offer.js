// The offer made when HP reaches 0 or leaves it (Player Core, "Knocked Out and Dying"). Never applied by itself.
import { setCondition } from './index.js'

const without = (list, ...ids) => list.filter((c) => !ids.includes(c.id))

/** @returns {null | { title, text, options: { label, danger?, apply: (list) => list }[] }} */
export function hpOffer(applied, before, after, immune = []) {
  const value = (id) => applied.find((c) => c.id === id)?.value || 0
  const [dying, wounded, doomed] = ['dying', 'wounded', 'doomed'].map(value)
  const deathAt = 4 - doomed
  const option = (n, label) => ({ label: `${label}: dying ${n}${n >= deathAt ? ', dead' : ''}`, danger: n >= deathAt, apply: (list) => setCondition(list, 'dying', Math.min(4, n)) })
  if (before > 0 && after === 0 && !dying) {
    return {
      title: 'Down to 0 HP', text: `Apply dying? ${wounded ? `Wounded ${wounded} adds to it. ` : ''}${doomed ? `Doomed ${doomed}: dies at dying ${deathAt}.` : ''}`.trim(),
      options: [option(1 + wounded, 'Hit'), option(2 + wounded, 'Critical hit'), ...(immune.includes('unconscious') ? [] : [{ label: 'Nonlethal: unconscious', apply: (list) => setCondition(list, 'unconscious') }])],
    }
  }
  if (before === 0 && after === 0 && dying) {
    return { title: 'Damage while dying', text: `Dying ${dying} goes up.`, options: [option(dying + 1, 'Hit'), option(dying + 2, 'Critical hit')] }
  }
  if (before === 0 && after > 0 && dying) {
    return {
      title: 'Back above 0 HP', text: `Lose dying and wake up? You become wounded ${wounded + 1}.`,
      options: [{ label: `Remove dying, wounded ${wounded + 1}`, apply: (list) => setCondition(without(list, 'dying', 'unconscious'), 'wounded', wounded + 1) }],
    }
  }
  if (before === 0 && after > 0 && applied.some((c) => c.id === 'unconscious')) {
    return { title: 'Back above 0 HP', text: 'Lose unconscious and wake up?', options: [{ label: 'Remove unconscious', apply: (list) => without(list, 'unconscious') }] }
  }
  return null
}
