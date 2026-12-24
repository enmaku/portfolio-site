<script setup>
// PROTOTYPE (#673). Floating switcher for the rune takes (arrow keys too), plus demo set-ups that go through the same model
// as the real controls. Not part of the design. Dev-only route.
import { state, commit } from '../editor-prototype/store.js'
import { ITEM_BY_NAME } from '../gear-prototype/gearData.js'
import { gs, makeItem, setAbp } from '../gear-prototype/gear.js'
defineProps({ current: { type: String, required: true } })
const emit = defineEmits(['cycle'])
const NAMES = { A: 'Slot board', B: 'Workbench', C: 'Work order' }
const give = (label, name, extra) => { commit(label); const it = makeItem(ITEM_BY_NAME[name].id, extra); state.gear.push(it); return it }
const DEMOS = [
  ['Over slots', 'Add a +1 striking longsword with Flaming and Frost: one slot, so Frost is dormant', () => { gs.runes = give('Demo: longsword', 'Longsword', { runes: { pot: 1, str: 1, props: ['Flaming', 'Frost'], reinf: 0 } }).uid }],
  ['Duplicate', 'Add a +2 spear with Flaming and Greater flaming: only the greater one counts', () => give('Demo: spear', 'Spear', { runes: { pot: 2, str: 0, props: ['Flaming', 'Greater flaming'], reinf: 0 } })],
  ['Runestone', 'Add a runestone holding Shock', () => { const s = give('Demo: runestone', 'Runestone', {}); s.name = 'Runestone (Shock)'; s.stone = { k: 'weapon', slot: 'props', value: 'Shock' } }],
  ['Resistant clothes', "Put +1 resilient, Energy-resistant (fire) and Shadow on the worn explorer's clothing", () => { const a = state.gear.find((g) => g.kind === 'armor' && g.on); if (!a) return; commit('Demo: armor runes'); a.runes = { pot: 1, str: 1, props: ['Energy-resistant (fire)', 'Shadow'], reinf: 0 } }],
  ['ABP', 'Automatic bonus progression on or off (same as Settings)', () => setAbp(!state.abp)],
  ['Platinum', 'Add 200 pp (2,000 gp; platinum keeps the coin Bulk down)', () => { state.money = { ...state.money, pp: state.money.pp + 200 } }],
]
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" @click="emit('cycle', -1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:170px">Runes {{ current }} · {{ NAMES[current] }}</div>
    <q-btn flat round dense icon="chevron_right" @click="emit('cycle', 1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn v-for="[l, tip, run] in DEMOS" :key="l" flat dense no-caps :label="l" :text-color="l === 'ABP' && state.abp ? 'teal-8' : undefined" @click="run()"><q-tooltip>{{ tip }}</q-tooltip></q-btn>
  </div>
</template>
