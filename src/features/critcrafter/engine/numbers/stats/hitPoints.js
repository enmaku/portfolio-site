// Ancestry HP, plus the class's HP and the Constitution modifier for every level (Player Core, "Hit Points").
import { signed } from '../../text/labels.js'

export default function hitPoints({ build, actor, level }) {
  const of = (category) => build.entries.find((e) => e.entry.category === category)?.entry
  const [ancestry, cls] = [of('ancestry'), of('class')]
  const con = actor.attributes.con.modifier
  const times = level > 1 ? ` × level ${level}` : ''
  return {
    key: 'hp', label: 'Max HP', selectors: ['hp'],
    base: [
      ancestry && { label: ancestry.name, value: actor.data.system.attributes.ancestryhp ?? ancestry.system.hp, type: 'base' },
      cls && { label: `${cls.name} (${cls.system.hp}${times})`, value: cls.system.hp * level, type: 'base' },
      cls && { label: `Con (${signed(con)}${times})`, value: con * level, type: 'ability' },
    ],
  }
}
