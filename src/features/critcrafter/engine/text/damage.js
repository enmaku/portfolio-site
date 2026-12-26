// "2d8+7 slashing + 1d6 persistent fire"
import { signed } from './labels.js'

/** @param {{ number: number, faces: number|null, bonus: number, type: string, category?: 'persistent'|'splash', extra?: object[] }} damage `extra`: damage that is rolled or counted apart */
export function damageText({ number, faces, bonus = 0, type, category, extra = [] }) {
  const dice = number && faces ? `${number}d${faces}` : ''
  const amount = dice ? `${dice}${bonus ? signed(bonus) : ''}` : String(bonus)
  const own = [amount, category === 'persistent' && 'persistent', type, category === 'splash' && 'splash'].filter(Boolean).join(' ')
  return [own, ...extra.map(damageText)].join(' + ')
}
