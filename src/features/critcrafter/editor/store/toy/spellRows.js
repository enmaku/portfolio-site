// Toy: a wizard's spell DC and attack, always trained. The spell tickets move them into the engine as `spell-dc:<source>` and
// `spell-attack:<source>` stats.
import { state } from '../state.js'
import { levelLines } from './levelLines.js'
import { target } from '../rows.js'

export function spellRows({ add, mods, L }) {
  if (state.slots.find((s) => s.id === 'class')?.ref !== 'class:wizard') return
  const own = [{ label: 'Int', v: mods.Int }, ...levelLines(L, 2), { label: 'Trained', v: 2 }]
  add('spell-dc:class:wizard', 'Spell DC', [{ label: 'Base', v: 10 }, ...own], { rank: 2 }, target('dc', 'int', 'spell'))
  add('spell-attack:class:wizard', 'Spell attack', own, { rank: 2 }, target('check', 'int', 'spell', 'attack'))
}
