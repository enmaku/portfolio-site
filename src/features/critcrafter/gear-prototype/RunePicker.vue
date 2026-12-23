<script setup>
// PROTOTYPE (#668). Picks one rune for one slot of a weapon or armor: potency, striking / resilient, or a property rune.
// Same picker rules as everywhere: ineligible (above your level, uncommon, already on the item, can't afford when buying)
// is hidden until "Show ineligible". Buy pays the rune's price; Add free is for runes found or etched for free.
import { ref, computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { RUNES, money } from './gearData.js'
import { gs, setRune, coinsCp, runeKind, fullName } from './gear.js'
const p = gs.runePick
const it = computed(() => state.gear.find((g) => g.uid === p.uid))
const k = runeKind(it.value)
const showBad = ref(false)
const mode = ref('buy')
const staged = ref(null)
const title = p.slot === 'pot' ? 'Potency rune' : p.slot === 'str' ? (k === 'weapon' ? 'Striking rune' : 'Resilient rune') : 'Property rune'
const list = computed(() => {
  const src = p.slot === 'props' ? RUNES[k].props.map((r) => ({ ...r, value: r.name })) : RUNES[k][p.slot].map((r, i) => (r ? { ...r, value: i } : null)).filter(Boolean)
  return src.map((r) => {
    let why = ''
    if (r.lvl > state.level) why = `Rune ${r.lvl}, above your level`
    else if (r.rarity && r.rarity !== 'common') why = 'Uncommon: needs access'
    else if (p.slot === 'props' && it.value.runes.props.includes(r.name)) why = 'Already on this item'
    else if (p.slot === 'str' && !it.value.runes.pot && !state.abp) why = 'Needs a potency rune first'
    else if (mode.value === 'buy' && r.price > coinsCp()) why = `Costs ${money(r.price)}`
    return { ...r, why }
  }).filter((r) => showBad.value || !r.why || r.value === current.value)
})
const current = computed(() => (p.slot === 'props' ? it.value.runes.props[p.idx] : it.value.runes[p.slot]))
function accept() { if (staged.value == null) return; setRune(it.value, p.slot, staged.value, { buy: mode.value === 'buy', idx: p.idx }); gs.runePick = null }
function clear() { setRune(it.value, p.slot, p.slot === 'props' ? null : 0, { idx: p.idx }); gs.runePick = null }
</script>
<template>
  <q-dialog :model-value="true" @hide="gs.runePick = null">
    <q-card class="tt-dialog-card" style="width:520px">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">{{ title }}</div><div class="text-caption text-grey-5">{{ fullName(it) }} · coins {{ money(coinsCp()) }}</div></div>
        <q-btn flat round dense icon="close" @click="gs.runePick = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pb-none"><q-toggle v-model="showBad" dense label="Show ineligible" /></q-card-section>
      <q-list separator class="q-mt-sm" style="max-height:380px;overflow:auto">
        <q-item v-for="r in list" :key="r.value" clickable :active="staged === r.value" active-class="bg-primary text-white" @click="staged = r.value" @dblclick="staged = r.value; accept()">
          <q-item-section><q-item-label>{{ r.name }}<span v-if="r.value === current" class="text-caption"> · on it now</span></q-item-label><q-item-label caption :class="staged === r.value ? 'text-white' : r.why ? 'text-warning' : 'text-grey-6'">{{ r.why || r.fx || '' }}</q-item-label></q-item-section>
          <q-item-section side :class="staged === r.value ? 'text-white' : ''">{{ money(r.price) }}</q-item-section>
          <q-item-section side><q-badge color="blue-grey-8" :label="r.lvl" /></q-item-section>
        </q-item>
        <q-item v-if="!list.length"><q-item-section class="text-grey-6">Nothing eligible. Turn on Show ineligible to see every rune.</q-item-section></q-item>
      </q-list>
      <q-card-actions class="q-px-md">
        <q-btn-toggle v-model="mode" no-caps unelevated dense toggle-color="primary" color="grey-9" :options="[{ label: 'Buy', value: 'buy' }, { label: 'Add free', value: 'free' }]" />
        <q-space />
        <q-btn v-if="current" flat no-caps color="negative" icon="delete" label="Remove rune" @click="clear" />
        <q-btn unelevated no-caps color="primary" :disable="staged == null" :label="mode === 'buy' ? 'Buy and etch' : 'Etch'" @click="accept" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
