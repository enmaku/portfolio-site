<script setup>
// PROTOTYPE (#668). Floating switcher for the Gear tab takes (arrow keys too) and demo
// changes that go through the same actions as the real controls. Dev-only route.
import { state } from '../editor-prototype/store.js'
import { ITEM_BY_NAME } from './gearData.js'
import { addItem } from './gear.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle'])
const NAMES = { A: 'Where it is', B: 'Loadout and cards', C: 'Ledger' }
const add = (n, o) => addItem(ITEM_BY_NAME[n].id, o)
const DEMOS = [
  ['Loot pile', 'Add a breastplate, full plate and a greataxe for free, loose: over the Bulk limit', () => { add('Breastplate'); add('Full plate'); add('Greataxe') }],
  ['Find a staff', 'Add a Staff of fire for free, carried: it becomes a source on the Spells tab', () => add('Staff of fire')],
  ['Occult wand', "Add an occult wand for free: this wizard doesn't cast occult spells, so it gets no source", () => add('Wand of Fear (occult, rank 1)')],
  ['Gold', 'Add 500 gp', () => { state.money = { ...state.money, gp: state.money.gp + 500 } }],
]
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:190px">Gear {{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn v-for="[l, tip, run] in DEMOS" :key="l" flat dense no-caps :label="l" @click="run()"><q-tooltip>{{ tip }}</q-tooltip></q-btn>
  </div>
</template>
