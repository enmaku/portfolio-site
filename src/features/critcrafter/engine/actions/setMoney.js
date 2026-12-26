// { type: 'setMoney', money: { pp, gp, sp, cp } }: the coins carried.
const COINS = ['pp', 'gp', 'sp', 'cp']

export default function setMoney(character, { money }) {
  const next = Object.fromEntries(COINS.map((k) => [k, Math.max(0, Math.floor(Number(money[k]) || 0))]))
  if (COINS.every((k) => next[k] === character.inventory.money[k])) return { character }
  return { character: { ...character, inventory: { ...character.inventory, money: next } }, label: 'Coins changed' }
}
