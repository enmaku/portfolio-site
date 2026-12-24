<script setup>
// PROTOTYPE (#673, variant A). Move one rune to another item, swap it with that item's rune, or put it in a runestone.
// Like for like (GM Core p. 225): a fundamental goes onto the same fundamental slot (swapping if one is there), a property
// rune into the property list (into a free slot, or dormant, or swapped). 10% of the rune's price (the higher of a pair),
// 1 day; a rune leaving a runestone is free. Items it can't go on are ineligible (hidden until Show ineligible).
import { ref, computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { money } from '../gear-prototype/gearData.js'
import { fullName, whereText, coinsCp } from '../gear-prototype/gear.js'
import { kindOf, slotCount, runeDef, usageWhy } from './runeRules.js'
import { rs, find, targetsFor, transfer, toStone, fee, runeName } from './runes.js'
const t = rs.transfer
const it = computed(() => find(t.uid))
const k = kindOf(it.value)
const value = computed(() => (t.slot === 'props' ? it.value.runes.props[t.idx] : it.value.runes[t.slot]))
const name = computed(() => runeName(k, t.slot, value.value))
const free = ref(false)
const showBad = ref(false)
const swapWith = ref({})
const rows = computed(() => targetsFor(it.value).map((g) => {
  let why = ''; let what = ''
  if (t.slot === 'props') {
    why = usageWhy(g, runeDef(k, value.value) || {})
    const n = slotCount(g, state); const used = g.runes.props.length
    what = used < n ? `Goes into a free slot (${used} of ${n} used)` : `No free slot (${used} of ${n} used): it would be dormant, or swap it`
  } else {
    const there = g.runes[t.slot]
    what = there ? `Swaps with its ${runeName(k, t.slot, there)}` : 'Its slot is empty'
  }
  const back = t.slot === 'props' ? (swapWith.value[g.uid] != null ? g.runes.props[swapWith.value[g.uid]] : null) : g.runes[t.slot] || null
  const cp = free.value ? 0 : Math.max(fee(k, t.slot, value.value), back ? fee(k, t.slot, back) : 0)
  if (!why && cp > coinsCp()) why = `Costs ${money(cp)}; you have ${money(coinsCp())}`
  return { g, why, what, cp }
}).filter((r) => showBad.value || !r.why))
const stoneCost = computed(() => (free.value ? 0 : 300 + fee(k, t.slot, value.value)))
function go(r) { transfer(it.value, t.slot, t.idx, r.g, { swapIdx: swapWith.value[r.g.uid] ?? null, free: free.value }); rs.transfer = null }
function stone() { toStone(it.value, t.slot, t.idx, { free: free.value }); rs.transfer = null }
</script>
<template>
  <q-dialog :model-value="true" @hide="rs.transfer = null">
    <q-card class="tt-dialog-card" style="width:600px;max-width:96vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">Move {{ name }}</div><div class="text-caption text-grey-5">From {{ fullName(it) }} · 10% of the rune's price ({{ money(fee(k, t.slot, value)) }}), 1 day</div></div>
        <q-btn flat round dense icon="close" @click="rs.transfer = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="row items-center q-gutter-md q-pb-none"><q-toggle v-model="free" dense label="No cost" /><q-toggle v-model="showBad" dense label="Show ineligible" /></q-card-section>
      <q-list separator class="q-mt-sm">
        <q-item v-for="r in rows" :key="r.g.uid">
          <q-item-section><q-item-label>{{ fullName(r.g) }} <span class="text-caption text-grey-6">· {{ whereText(r.g) }}</span></q-item-label>
            <q-item-label caption :class="r.why ? 'text-warning' : ''">{{ r.why ? (r.why.startsWith('Costs') ? r.why : r.why + ': transferring onto it is an automatic critical failure') : r.what }}</q-item-label>
            <q-select v-if="t.slot === 'props' && r.g.runes.props.length" v-model="swapWith[r.g.uid]" dense outlined emit-value map-options clearable class="q-mt-xs" style="max-width:260px" label="Swap with (optional)" :options="r.g.runes.props.map((p, i) => ({ label: p, value: i }))" /></q-item-section>
          <q-item-section side><q-btn unelevated no-caps color="primary" :disable="!!r.why && r.why.startsWith('Costs')" :label="(swapWith[r.g.uid] != null || (t.slot !== 'props' && r.g.runes[t.slot]) ? 'Swap' : 'Move') + (r.cp ? ' · ' + money(r.cp) : '')" @click="go(r)" /></q-item-section>
        </q-item>
        <q-item v-if="!rows.length"><q-item-section class="text-grey-6">Nothing eligible. Turn on No cost or Show ineligible, or put it in a runestone.</q-item-section></q-item>
        <q-item>
          <q-item-section avatar><span class="ep-rune" aria-hidden="true">ᚱ</span></q-item-section>
          <q-item-section><q-item-label>Into a new runestone</q-item-label><q-item-label caption>A 3 gp stone plus the transfer fee. Moving it out of the stone later is free; the stone is destroyed.</q-item-label></q-item-section>
          <q-item-section side><q-btn outline no-caps color="primary" :disable="stoneCost > coinsCp()" :label="'Runestone' + (stoneCost ? ' · ' + money(stoneCost) : '')" @click="stone" /></q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-dialog>
</template>
