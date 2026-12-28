// { type: 'setLevel', level }. Going down keeps every pick: slots above the level are planned ahead.
import { MAX_LEVEL } from '../build/levels.js'

export default function setLevel(character, { level }) {
  const to = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)))
  return { character: to === character.level ? character : { ...character, level: to }, label: `Level ${to > character.level ? 'up' : 'down'} to ${to}` }
}
