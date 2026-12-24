<script setup>
// PROTOTYPE (#704). Floating switcher for the takes (arrow keys too) and demo set-ups. Not part of the design. Dev-only route.
import { computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, commit, shown, undo } from '../editor-prototype/store.js'
import { ITEM_BY_NAME } from '../gear-prototype/gearData.js'
import { gs, makeItem, setAbp } from '../gear-prototype/gear.js'
import { rs } from '../runes-prototype/runes.js'
import { lib, nav } from '../library-prototype/library.js'
import { dorm, startAsking } from './dorm.js'
import FilesPanel from './FilesPanel.vue'
const route = useRoute(); const router = useRouter()
const TAKES = { A: 'Sockets and shelf', B: 'Checklist', C: 'Ask when it happens', now: 'Menu on each rune (current)' }
const keys = Object.keys(TAKES)
const cur = computed(() => dorm.take)
function cycle(d) { const k = keys[(keys.indexOf(cur.value) + d + keys.length) % keys.length]; router.replace({ query: { ...route.query, dorm: k } }) }
// Each demo starts by dropping the weapons the last one added.
const clear = () => { rs.pick = null; rs.transfer = null; dorm.ask = null; dorm.notice = null; dorm.queue = []; gs.runes = null; state.gear = state.gear.filter((g) => !g.demo) }
const add = (name, pot, props) => { const it = makeItem(ITEM_BY_NAME[name].id, { demo: true, runes: { pot, str: 1, props, reinf: 0 } }); state.gear.push(it); return it.uid }
const later = (fn) => nextTick(() => setTimeout(fn, 60))
const DEMOS = {
  one: ['1 slot, 2 runes', '+1 longsword with Flaming and Frost', () => { clear(); if (state.abp) setAbp(false); commit('Demo: longsword'); const u = add('Longsword', 1, ['Flaming', 'Frost']); later(() => { gs.runes = u }) }],
  two: ['2 slots, 4 runes', '+2 longsword with Flaming, Frost, Shock and Ghost touch', () => { clear(); if (state.abp) setAbp(false); commit('Demo: longsword'); const u = add('Longsword', 2, ['Flaming', 'Frost', 'Shock', 'Ghost touch']); later(() => { gs.runes = u }) }],
  lose: ['Lose a slot', '+3 longsword with three runes drops to +2, as when its potency rune is swapped for a lower one', () => { clear(); if (state.abp) setAbp(false); commit('Demo: longsword'); const u = add('Longsword', 3, ['Flaming', 'Frost', 'Shock']); later(() => { const g = state.gear.find((x) => x.uid === u); commit(`Swapped the potency rune on ${shown(g)} for a +2`); g.runes.pot = 2 }) }],
  abp: ['ABP hits two items', 'Two +2 weapons with two runes each, then automatic bonus progression goes on: one slot each at level 5', () => { clear(); if (state.abp) setAbp(false); commit('Demo: two weapons'); add('Longsword', 2, ['Flaming', 'Frost']); add('Spear', 2, ['Shock', 'Returning']); later(() => setAbp(true)) }],
}
function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return
  if (e.key === 'ArrowLeft') cycle(-1)
  if (e.key === 'ArrowRight') cycle(1)
}
let stop
onMounted(() => {
  window.addEventListener('keydown', onKey); stop = startAsking()
  if (route.query.files) dorm.files = true
  // Land in an open character (ids change on every load), then run ?demo=.
  if (!lib.openId) nav.open(lib.chars[0].id, { replace: true })
  setTimeout(() => DEMOS[route.query.demo]?.[2](), 400)
})
onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); stop?.() })
</script>
<template>
  <FilesPanel v-if="dorm.files" />
  <div class="ep-switcher row items-center no-wrap">
    <q-btn flat round dense icon="chevron_left" aria-label="Previous take" @click="cycle(-1)" />
    <div class="q-px-sm text-weight-bold text-center" style="min-width:230px">{{ cur === 'now' ? '' : cur + ' · ' }}{{ TAKES[cur] }}</div>
    <q-btn flat round dense icon="chevron_right" aria-label="Next take" @click="cycle(1)" />
    <q-separator vertical class="q-mx-sm" />
    <q-btn v-for="(d, k) in DEMOS" :key="k" flat dense no-caps class="q-px-sm" :label="d[0]" @click="d[2]()"><q-tooltip>{{ d[1] }}</q-tooltip></q-btn>
    <q-btn flat dense no-caps class="q-px-sm" label="Files" icon="data_object" :text-color="dorm.files ? 'deep-orange-9' : undefined" @click="dorm.files = !dorm.files"><q-tooltip>Show what the saved character and the Pathbuilder export say, live</q-tooltip></q-btn>
    <q-btn flat round dense icon="undo" aria-label="Undo" :disable="!state.history.length" @click="undo()"><q-tooltip>Undo {{ state.history[state.history.length - 1]?.label }}</q-tooltip></q-btn>
  </div>
</template>
