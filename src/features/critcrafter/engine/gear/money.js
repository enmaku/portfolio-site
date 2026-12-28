// Coins: { pp, gp, sp, cp }, never below nothing. Amounts are in copper pieces.
export const COINS = ['pp', 'gp', 'sp', 'cp']
const COPPER = { pp: 1000, gp: 100, sp: 10, cp: 1 }

export const cleanCoins = (money) => Object.fromEntries(COINS.map((k) => [k, Math.max(0, Math.floor(Number(money[k]) || 0))]))
export const copperOf = (money) => COINS.reduce((t, k) => t + (money[k] || 0) * COPPER[k], 0)

// The platinum held stays as platinum as far as the total reaches; the rest is in the largest of the other coins.
function coinsFor(total, pp) {
  const kept = Math.min(pp, Math.floor(total / 1000))
  const rest = total - kept * 1000
  return { pp: kept, gp: Math.floor(rest / 100), sp: Math.floor((rest % 100) / 10), cp: rest % 10 }
}
/** The coins after paying, or null when there aren't enough. */
export const spend = (money, cp) => (cp > copperOf(money) ? null : coinsFor(copperOf(money) - cp, money.pp))
export const earn = (money, cp) => coinsFor(copperOf(money) + cp, money.pp)
