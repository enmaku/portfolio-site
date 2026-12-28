// { type: 'setMoney', money: { pp, gp, sp, cp } }: the coins carried.
import { cleanCoins, COINS } from '../gear/money.js'

export default function setMoney(character, { money }) {
  const next = cleanCoins(money)
  if (COINS.every((k) => next[k] === character.inventory.money[k])) return { character }
  return { character: { ...character, inventory: { ...character.inventory, money: next } }, label: 'Coins changed' }
}
