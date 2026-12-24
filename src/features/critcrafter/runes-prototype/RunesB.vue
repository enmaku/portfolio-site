<script setup>
// PROTOTYPE (#673) take B: a workbench. This item on the left; on the right, whatever it trades runes with: another weapon
// or armor, a runestone, or the rune catalogue (buy, craft or add free). Select a rune on one side (and optionally one on the
// other) and move or swap it with the buttons in the middle; the cost (10% of the price, the higher of a pair, 1 day) is on
// the button. Transfer is the main verb here, not a menu entry.
import { ref, computed, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { money } from '../gear-prototype/gearData.js'
import { fullName, whereText } from '../gear-prototype/gear.js'
import { kindOf, slotCount, propStatus, statusNote, FUND, runeDef, usageWhy, isSpecific } from './runeRules.js'
import { rs, fundFx, removeRune, transfer, fee, runeName, choices, etch, HOW, HOW_TIP, targetsFor } from './runes.js'
import AbpBand from './AbpBand.vue'
const props = defineProps({ it: { type: Object, required: true } })
const k = computed(() => kindOf(props.it))
const other = ref(rs.bench || 'catalogue')
watch(other, (v) => { rs.bench = v; sel.value = { L: null, R: null } })
const sel = ref({ L: null, R: null })
const free = ref(false)
const how = ref('buy')
const showBad = ref(false)
const partners = computed(() => [{ label: 'Rune catalogue (buy, craft, add free)', value: 'catalogue' },
  ...targetsFor(props.it).map((g) => ({ label: `${fullName(g)} · ${whereText(g)}`, value: g.uid })),
  ...state.gear.filter((g) => g.kind === 'runestone' && g.stone?.k === k.value).map((g) => ({ label: `${g.name} · runestone`, value: g.uid }))])
const right = computed(() => (other.value === 'catalogue' ? null : state.gear.find((g) => g.uid === other.value) || null))
watch(right, (r) => { if (!r && other.value !== 'catalogue') other.value = 'catalogue' })
function rowsOf(g) {
  if (!g) return []
  if (g.kind === 'runestone') return [{ slot: g.stone.slot, idx: null, name: runeName(g.stone.k, g.stone.slot, g.stone.value), sub: 'In the runestone: free to move out', group: 'Runestone' }]
  const kk = kindOf(g); const out = []
  for (const [slot, label] of FUND[kk]) out.push({ slot, idx: null, group: kk === 'shield' ? 'Reinforcing' : 'Fundamental', empty: !g.runes[slot], name: g.runes[slot] ? runeName(kk, slot, g.runes[slot]) : `No ${label.toLowerCase()} rune`, sub: g.runes[slot] ? fundFx(kk, slot, g.runes[slot]) : '', aside: state.abp && kk !== 'shield' && !!g.runes[slot] })
  if (kk === 'shield') return out
  const n = slotCount(g, state); const ps = propStatus(g, state)
  ps.forEach((x) => out.push({ slot: 'props', idx: x.i, group: x.status === 'dormant' ? 'Dormant · no slot' : `Property runes · ${n} slot${n === 1 ? '' : 's'}`, name: x.name, sub: x.def?.fx || '', struck: x.status !== 'active', note: statusNote(x) }))
  for (let i = ps.filter((x) => x.status !== 'dormant').length; i < n; i++) out.push({ slot: 'props', idx: null, group: `Property runes · ${n} slot${n === 1 ? '' : 's'}`, empty: true, name: 'Empty slot' })
  return out
}
const L = computed(() => rowsOf(props.it))
const R = computed(() => rowsOf(right.value))
const groups = (rows) => [...new Set(rows.map((r) => r.group))].map((g) => ({ g, rows: rows.filter((r) => r.group === g) }))
const same = (a, b) => a && b && a.slot === b.slot && a.idx === b.idx
const toggle = (side, r) => { if (r.empty) return; sel.value = { ...sel.value, [side]: same(sel.value[side], r) ? null : r } }
const valueOf = (g, r) => (g.kind === 'runestone' ? g.stone.value : r.slot === 'props' ? g.runes.props[r.idx] : g.runes[r.slot])
const kindOfRow = (g) => (g.kind === 'runestone' ? g.stone.k : kindOf(g))
function plan(dir) {
  const [fromG, toG, a, b] = dir === 'LR' ? [props.it, right.value, sel.value.L, sel.value.R] : [right.value, props.it, sel.value.R, sel.value.L]
  if (!a || !toG) return null
  if (toG.kind === 'runestone') return { why: 'A runestone holds one rune: move it out first' }
  if (b && (b.slot === 'props') !== (a.slot === 'props')) return { why: 'Like for like: a fundamental swaps only with a fundamental, a property rune with a property rune' }
  if (b && a.slot !== 'props' && a.slot !== b.slot) return { why: 'Like for like: potency with potency, striking or resilient with its own kind' }
  const v = valueOf(fromG, a); const kk = kindOfRow(fromG)
  const usage = a.slot === 'props' ? usageWhy(toG, runeDef(kk, v) || {}) : ''
  const back = a.slot === 'props' ? (b ? valueOf(toG, b) : null) : toG.runes[a.slot] || null
  const stone = fromG.kind === 'runestone'
  const cp = stone || free.value ? 0 : Math.max(fee(kk, a.slot, v), back ? fee(kk, a.slot, back) : 0)
  return { fromG, toG, a, b, cp, usage, swap: !!back, label: `${back ? 'Swap' : 'Move'} ${runeName(kk, a.slot, v)}${back ? ' and ' + runeName(kk, a.slot, back) : ''}` }
}
const lr = computed(() => plan('LR'))
const rl = computed(() => plan('RL'))
function run(p) { transfer(p.fromG, p.a.slot, p.a.idx, p.toG, { swapIdx: p.b?.slot === 'props' ? p.b.idx : null, free: free.value }); sel.value = { L: null, R: null } }
// Catalogue side
const cat = computed(() => {
  if (right.value) return []
  const out = []
  for (const [slot, label] of FUND[k.value]) if (!(state.abp && k.value !== 'shield')) { const all = choices(props.it, slot, null, how.value); out.push({ head: label + ' rune', poor: all.some((x) => x.why.startsWith('Costs')), list: all.filter((x) => showBad.value || !x.why).map((x) => ({ ...x, slot })) }) }
  if (k.value !== 'shield') { const all = choices(props.it, 'props', null, how.value); out.push({ head: 'Property runes', poor: all.some((x) => x.why.startsWith('Costs')), list: all.filter((x) => showBad.value || !x.why).map((x) => ({ ...x, slot: 'props' })) }) }
  return out
})
function buy(x) { if (x.energy) { rs.pick = { uid: props.it.uid, slot: 'props', idx: null, how: how.value }; return } etch(props.it, x.slot, x.value, how.value, null) }
</script>
<template>
  <div>
    <AbpBand v-if="state.abp && k !== 'shield'" :it="it" class="q-mb-sm" />
    <q-banner v-if="isSpecific(it)" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="warning" /></template>{{ it.name }} is a specific magic item: it can't take property runes (GM Core p. 225).</q-banner>
    <div class="row no-wrap q-col-gutter-md">
      <div class="col">
        <div class="cc-label">This item</div>
        <div class="text-weight-bold q-mb-xs">{{ fullName(it) }}</div>
        <template v-for="gr in groups(L)" :key="gr.g">
          <div class="text-caption q-mt-sm" :class="gr.g.startsWith('Dormant') ? 'text-amber-4' : 'text-grey-5'">{{ gr.g }}</div>
          <div v-for="r in gr.rows" :key="r.slot + r.idx + r.name" class="rn-row row items-center no-wrap" :class="{ 'rn-row--sel': same(sel.L, r), 'rn-row--empty': r.empty }" @click="toggle('L', r)">
            <div class="col"><div :class="{ 'ep-struck': r.struck || r.aside }" style="display:inline-block">{{ r.name }}</div><div class="text-caption text-grey-6 ellipsis">{{ r.aside ? 'Set aside: automatic bonus progression' : r.note || r.sub }}</div></div>
            <q-btn v-if="!r.empty" flat round dense size="sm" icon="delete" color="negative" :aria-label="'Remove ' + r.name" @click.stop="removeRune(it, r.slot, r.idx)"><q-tooltip>Remove {{ r.name }}</q-tooltip></q-btn>
          </div>
        </template>
      </div>
      <div class="column items-center justify-center q-gutter-sm" style="width:170px">
        <template v-if="right">
          <q-btn unelevated no-caps color="primary" icon-right="east" :disable="!lr || !!lr.why" :label="lr?.swap ? 'Swap' : 'Move'" class="full-width" @click="run(lr)" />
          <q-btn unelevated no-caps color="primary" icon="west" :disable="!rl || !!rl.why" :label="rl?.swap ? 'Swap' : 'Move'" class="full-width" @click="run(rl)" />
          <div class="text-caption text-center text-grey-5" style="min-height:48px">
            <template v-if="(lr && !lr.why) || (rl && !rl.why)">{{ (lr && !lr.why ? lr : rl).label }}: {{ (lr && !lr.why ? lr : rl).cp ? money((lr && !lr.why ? lr : rl).cp) + ', 1 day' : 'free' }}<div v-if="(lr && !lr.why ? lr : rl).usage" class="text-warning">{{ (lr && !lr.why ? lr : rl).usage }}: an automatic critical failure</div></template>
            <span v-else-if="lr?.why || rl?.why" class="text-warning">{{ lr?.why || rl?.why }}</span>
            <span v-else>Select a rune on either side; select one on both sides to swap.</span>
          </div>
          <q-toggle v-model="free" dense label="No cost" />
        </template>
        <template v-else><q-icon name="west" size="28px" class="text-grey-6" /><div class="text-caption text-center text-grey-5">Pick a rune on the right to put it on this item.</div></template>
      </div>
      <div class="col">
        <q-select v-model="other" dense outlined emit-value map-options :options="partners" label="Work with" class="q-mb-xs" />
        <template v-if="right">
          <template v-for="gr in groups(R)" :key="gr.g">
            <div class="text-caption q-mt-sm" :class="gr.g.startsWith('Dormant') ? 'text-amber-4' : 'text-grey-5'">{{ gr.g }}</div>
            <div v-for="r in gr.rows" :key="r.slot + r.idx + r.name" class="rn-row row items-center no-wrap" :class="{ 'rn-row--sel': same(sel.R, r), 'rn-row--empty': r.empty }" @click="toggle('R', r)">
              <div class="col"><div :class="{ 'ep-struck': r.struck || r.aside }" style="display:inline-block">{{ r.name }}</div><div class="text-caption text-grey-6 ellipsis">{{ r.aside ? 'Set aside: automatic bonus progression' : r.note || r.sub }}</div></div>
            </div>
          </template>
        </template>
        <template v-else>
          <div class="row items-center q-gutter-sm q-mb-xs"><q-btn-toggle v-model="how" no-caps unelevated dense toggle-color="primary" color="grey-9" :options="HOW" /><q-toggle v-model="showBad" dense label="Show ineligible" /></div>
          <div class="text-caption text-grey-6 q-mb-xs">{{ HOW_TIP[how] }}</div>
          <div style="max-height:360px;overflow:auto">
            <template v-for="sec in cat" :key="sec.head">
              <div class="text-caption text-grey-5 q-mt-sm">{{ sec.head }}</div>
              <div v-for="x in sec.list" :key="sec.head + x.value" class="rn-row row items-center no-wrap">
                <q-btn flat dense no-caps color="primary" icon="west" :disable="!!x.why" class="q-mr-xs" @click="buy(x)"><q-tooltip>{{ how === 'free' ? 'Add' : how === 'craft' ? 'Etch' : 'Buy and etch' }}</q-tooltip></q-btn>
                <div class="col"><div>{{ x.name }} <q-badge color="blue-grey-8" :label="x.lvl" class="q-ml-xs" /></div><div class="text-caption ellipsis" :class="x.why ? 'text-warning' : 'text-grey-6'">{{ x.why || x.fx }}</div></div>
                <div class="text-caption q-ml-sm">{{ how === 'free' ? 'free' : money(x.cost) }}</div>
              </div>
              <div v-if="!sec.list.length" class="text-caption text-grey-6">{{ sec.poor && how !== 'free' ? 'Nothing you can afford to buy.' : 'Nothing eligible.' }}<q-btn v-if="sec.poor && how !== 'free'" flat dense no-caps color="primary" label="Add free instead" class="q-ml-xs" @click="how = 'free'" /></div>
            </template>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
<style scoped>
.rn-row { padding: 4px 8px; border-radius: 6px; border: 1px solid transparent; cursor: pointer; }
.rn-row:hover { background: rgba(255,255,255,.05); }
.rn-row--sel { border-color: var(--q-primary); background: rgba(25,118,210,.18); }
.rn-row--empty { color: #8a8a8a; border-style: dashed; border-color: rgba(255,255,255,.12); cursor: default; }
</style>
