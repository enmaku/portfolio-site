<script setup>
// #673: move one rune to another item, swap it with that item's rune, or put it in a runestone.
// What it costs, where it can go and why not are the engine's (engine/gear/transfer.js). Items it can't go on are ineligible
// (hidden until Show ineligible).
import { ref, computed } from 'vue'
import { money } from '../gear/gearData.js'
import { fullName, whereText, coinsCp } from '../gear/gear.js'
import { kindOf } from './runeRules.js'
import { rs, find, targets, transfer, toStone, stonePlan, runeName } from './runes.js'
const t = rs.transfer
const it = computed(() => find(t.uid))
const k = kindOf(it.value)
const value = computed(() => (t.slot === 'props' ? it.value.runes.props[t.idx] : it.value.runes[t.slot]))
const name = computed(() => runeName(k, t.slot, value.value))
const free = ref(false)
const showBad = ref(false)
const swapWith = ref({})
const noted = (w) => (w.k === 'cost' ? `Costs ${money(w.cp)}; you have ${money(coinsCp())}` : w.k === 'usage' ? `${w.text}: transferring onto it is an automatic critical failure` : w.text)
const whatOf = (r) => {
  if (t.slot === 'props') return r.used < r.slots ? `Goes into a free slot (${r.used} of ${r.slots} used)` : `No free slot (${r.used} of ${r.slots} used): it would be dormant, or swap it`
  return r.back ? `Swaps with its ${r.back}` : 'Its slot is empty'
}
const rows = computed(() => targets(it.value, t.slot, t.idx, { free: free.value, swaps: swapWith.value })
  .map((r) => ({ ...r, g: find(r.uid), why: r.whys.map(noted).join(' · '), stop: r.whys.some((w) => w.k === 'cost' || w.k === 'name'), what: whatOf(r) }))
  .filter((r) => showBad.value || !r.why))
const plan = computed(() => stonePlan(it.value, t.slot, t.idx, { free: free.value }))
const stoneCost = computed(() => plan.value?.cp || 0)
function go(r) { transfer(it.value, t.slot, t.idx, r.g, { swapIdx: swapWith.value[r.g.uid] ?? null, free: free.value }); rs.transfer = null }
function stone() { toStone(it.value, t.slot, t.idx, { free: free.value }); rs.transfer = null }
</script>
<template>
  <q-dialog :aria-label="`Move ${name}`" :model-value="true" @hide="rs.transfer = null">
    <q-card class="tt-dialog-card" style="width:600px;max-width:96vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">Move {{ name }}</div><div class="text-caption text-grey-5">From {{ fullName(it) }} · 10% of the rune's price ({{ money(plan?.fee || 0) }}), 1 day</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="rs.transfer = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="row items-center q-gutter-md q-pb-none"><q-toggle v-model="free" dense label="No cost" /><q-toggle v-model="showBad" dense label="Show ineligible" /></q-card-section>
      <q-list separator class="q-mt-sm">
        <q-item v-for="r in rows" :key="r.g.uid">
          <q-item-section><q-item-label>{{ fullName(r.g) }} <span class="text-caption text-grey-6">· {{ whereText(r.g) }}</span></q-item-label>
            <q-item-label caption :class="r.why ? 'text-warning' : ''">{{ r.why || r.what }}</q-item-label>
            <q-select v-if="t.slot === 'props' && r.g.runes.props.length" v-model="swapWith[r.g.uid]" dense outlined emit-value map-options clearable class="q-mt-xs" style="max-width:260px" label="Swap with (optional)" :options="r.g.runes.props.map((p, i) => ({ label: p, value: i }))" /></q-item-section>
          <q-item-section side><q-btn unelevated no-caps color="primary" :disable="r.stop" :label="(r.back ? 'Swap' : 'Move') + (r.cp ? ' · ' + money(r.cp) : '')" @click="go(r)" /></q-item-section>
        </q-item>
        <q-item v-if="!rows.length"><q-item-section class="text-grey-6">Nothing eligible. Turn on No cost or Show ineligible, or put it in a runestone.</q-item-section></q-item>
        <q-item>
          <q-item-section avatar><span class="ep-rune" aria-hidden="true">ᚱ</span></q-item-section>
          <q-item-section><q-item-label>Into a new runestone</q-item-label><q-item-label caption>A 3 gp stone plus the transfer fee. Moving it out of the stone later is free; the stone is destroyed.</q-item-label></q-item-section>
          <q-item-section side><q-btn outline no-caps color="primary" :disable="!plan || stoneCost > coinsCp()" :label="'Runestone' + (stoneCost ? ' · ' + money(stoneCost) : '')" @click="stone" /></q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-dialog>
</template>
