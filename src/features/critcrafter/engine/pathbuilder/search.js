// The level-plan solver (research #689 and #690): which skill was trained and raised at which level, from the final ranks.
// Nothing in an export says, so it is a guess: front-load with lookahead. At each choice the skill with the most steps left
// (then the highest final rank, then by name) is taken, among the moves that can still reach the final ranks.
//
// Events come in the order the engine applies them:
//   { type: 'fixed', level, ranks: { skill: rank } }        what entries train or raise by themselves
//   { type: 'pick', level, slot, count, among? }            skills to become trained in
//   { type: 'increase', level, slot, among? }               one skill up a rank
//   { type: 'require', level, meets(rankOf) }               a prerequisite of that level's picks

const BUDGET = 100000

/** The highest rank a skill increase can reach at a level (Player Core, "Skill Increases"). */
export const cap = (level) => (level >= 15 ? 4 : level >= 7 ? 3 : 2)

/**
 * @param {object[]} events
 * @param {Record<string, number>} target final ranks, by skill id
 * @returns {{ exact: boolean, picks: Record<string, string[]>, increases: Record<string, string>, short: Record<string, number>, skipped: number }}
 *   `exact`: the final ranks are reached; `skipped`: picks left empty; `short`: the ranks no legal plan reaches.
 */
export function solve(events, target) {
  const skills = Object.keys(target).filter((s) => target[s] > 0).sort()
  const goal = skills.map((s) => target[s])
  const at = new Map(skills.map((s, i) => [s, i]))
  const units = events.flatMap((e) => (e.type === 'pick' ? Array.from({ length: e.count }, (_, n) => ({ ...e, n })) : [e]))
  const plan = (goals) => {
    let context = prepare(units, skills, at, goals)
    for (const skips of [false, true]) {
      const found = search(context, { skips })
      if (found) return { context, found }
    }
    // The prerequisites can't all be met: keep each, in level order, that still leaves a plan. The pick a dropped one
    // belongs to is judged afterwards.
    let kept = units.filter((u) => u.type !== 'require')
    let found = null
    for (const u of [null, ...units.filter((x) => x.type === 'require')]) {
      const tried = u ? units.filter((x) => x === u || kept.includes(x)) : kept
      const next = prepare(tried, skills, at, goals)
      const got = search(next, { skips: false }) || search(next, { skips: true })
      if (got) [kept, context, found] = [tried, next, got]
      else if (!u) break
    }
    return { context, found }
  }
  let { context, found } = plan(goal)
  if (!found) {
    // Aim for what can be reached, so the rest is still planned properly.
    const reached = greedy(context)
    const again = plan(reached.state)
    if (again.found) ({ context, found } = again)
    else found = reached
  }
  return read({ units: context.units, skills, goal }, found)
}

function prepare(units, skills, at, goal) {
  const n = skills.length
  // What fixed grants still to come give each skill, and what is left to spend, from each position on.
  const later = Array(units.length + 1)
  const left = Array(units.length + 1)
  later[units.length] = Array(n).fill(0)
  left[units.length] = { all: 0, master: 0, legendary: 0 }
  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i]
    later[i] = later[i + 1].slice()
    left[i] = { ...left[i + 1] }
    if (u.type === 'fixed') for (const [s, r] of Object.entries(u.ranks)) if (at.has(s)) later[i][at.get(s)] = Math.max(later[i][at.get(s)], r)
    if (u.type === 'pick' || u.type === 'increase') left[i].all++
    if (u.type === 'increase' && u.level >= 7) left[i].master++
    if (u.type === 'increase' && u.level >= 15) left[i].legendary++
  }
  return { units, skills, at, goal, later, left }
}

/** Ranks still to be got by choices: the whole, and the steps that only an increase from level 7 or 15 on can give. */
function hopeless({ goal, later, left }, i, state) {
  let all = 0, master = 0, legendary = 0
  for (let s = 0; s < goal.length; s++) {
    const has = Math.max(state[s], later[i][s])
    all += Math.max(0, goal[s] - has)
    master += Math.max(0, goal[s] - Math.max(has, 2))
    legendary += Math.max(0, goal[s] - Math.max(has, 3))
  }
  return all > left[i].all || master > left[i].master || legendary > left[i].legendary
}

/** The moves of a choice, best first. `after` keeps the picks of one slot in one order, so each set of them is tried once. */
function moves({ units, skills, at, goal, later }, i, state, after) {
  const u = units[i]
  const allowed = u.among ? u.among.map((s) => at.get(s)).filter((s) => s !== undefined) : skills.map((_, s) => s)
  if (u.type === 'increase') {
    return allowed.filter((s) => state[s] < goal[s] && state[s] + 1 <= cap(u.level))
      .sort((a, b) => (goal[b] - state[b]) - (goal[a] - state[a]) || goal[b] - goal[a] || a - b).map((s) => ({ s, rank: state[s] + 1 }))
  }
  // A free pick goes first to what no later grant trains.
  const order = allowed.filter((s) => state[s] < 1).sort((a, b) => (later[i][a] > 0) - (later[i][b] > 0) || goal[b] - goal[a] || a - b)
  const from = after === null ? 0 : order.indexOf(after) + 1
  return order.slice(from).map((s) => ({ s, rank: 1 }))
}

const raised = (state, at, ranks) => {
  const next = state.slice()
  for (const [s, r] of Object.entries(ranks)) if (at.has(s)) next[at.get(s)] = Math.max(next[at.get(s)], r)
  return next
}
const meets = (u, at, state) => u.meets((s) => (at.has(s) ? state[at.get(s)] : 0))

/** Depth first in the tie-break's order: the first plan found is the front-loaded one among those that finish. */
function search(context, { skips }) {
  const { units, at, goal, skills } = context
  const dead = new Set()
  let nodes = 0
  const chosen = Array(units.length).fill(null)
  function visit(i, state, after) {
    if (i === units.length) return state.every((r, s) => r >= goal[s]) ? state : null
    const u = units[i]
    if (u.type === 'fixed') return visit(i + 1, raised(state, at, u.ranks), null)
    if (u.type === 'require') return meets(u, at, state) ? visit(i + 1, state, null) : null
    if (++nodes > BUDGET || hopeless(context, i, state)) return null
    // Without skips every choice must still have somewhere to go.
    if (!skips && state.reduce((t, r, s) => t + goal[s] - r, 0) < context.left[i].all) return null
    const prior = u.type === 'pick' && u.n > 0 ? after : null
    const key = `${i} ${prior} ${state.join('')}`
    if (dead.has(key)) return null
    for (const { s, rank } of moves(context, i, state, prior)) {
      const next = state.slice()
      next[s] = rank
      const found = visit(i + 1, next, s)
      if (found) { chosen[i] = skills[s]; return found }
    }
    if (skips) {
      const found = visit(i + 1, state, prior)
      if (found) { chosen[i] = null; return found }
    }
    dead.add(key)
    return null
  }
  const state = visit(0, goal.map(() => 0), null)
  return state && { state, chosen }
}

/** No plan reaches the final ranks: place what can be placed and leave the rest. */
function greedy(context) {
  const { units, at, goal, skills } = context
  let state = goal.map(() => 0)
  let after = null
  const chosen = units.map((u, i) => {
    if (u.type === 'fixed') state = raised(state, at, u.ranks).map((r, s) => Math.min(r, goal[s]))
    if (u.type !== 'pick' && u.type !== 'increase') return null
    const [move] = moves(context, i, state, u.type === 'pick' && u.n > 0 ? after : null)
    if (!move) return null
    state[move.s] = move.rank
    after = move.s
    return skills[move.s]
  })
  return { state, chosen }
}

function read({ units, skills, goal }, { state, chosen }) {
  const picks = {}
  const increases = {}
  let skipped = 0
  units.forEach((u, i) => {
    if (u.type !== 'pick' && u.type !== 'increase') return
    if (!chosen[i]) { skipped++; return }
    if (u.type === 'increase') increases[u.slot] = chosen[i]
    else (picks[u.slot] ??= []).push(chosen[i])
  })
  const short = Object.fromEntries(skills.map((s, i) => [s, goal[i] - state[i]]).filter(([, d]) => d > 0))
  return { exact: !Object.keys(short).length, picks, increases, short, skipped }
}
