<script setup>
// PROTOTYPE (#666), variant C "Board": a Conditions tab in the reference area with every condition as a toggle tile.
// Choose who at the top; click a tile to turn it on (valued ones start at 1) or off; −/+ on an active tile; (i) for detail.
import { ref, computed } from 'vue'
import { CONDITIONS, COMMON, BY_ID, SUMMARY, resolveActive, condColor } from './conditions.js'
import { state } from '../editor-prototype/store.js'
import { WHO, setCond, stepCond, removeCond } from './condActions.js'
import { hover } from './condUi.js'
import CondDetail from './CondDetail.vue'
const who = computed({ get: () => state.boardWho || 'self', set: (v) => { state.boardWho = v } })
const q = ref('')
const focus = ref(null)
const act = computed(() => resolveActive(state.conds[who.value]))
const applied = (id) => state.conds[who.value].filter((c) => c.id === id)
const via = (id) => act.value.find((x) => x.id === id && x.from)?.from
const tiles = computed(() => {
  const t = q.value.toLowerCase()
  const all = [...CONDITIONS].sort((a, b) => a.name.localeCompare(b.name)).filter((c) => !t || c.name.toLowerCase().includes(t))
  return t ? [{ label: 'Matches', items: all }] : [{ label: 'Common', items: COMMON }, { label: 'All', items: all.filter((c) => !c.common) }]
})
function tap(c) {
  if (c.detail) { state.condPicker = { who: who.value, id: c.id }; return }
  const cur = applied(c.id)[0]
  if (cur) removeCond(who.value, cur); else setCond(who.value, c.id, 1)
  focus.value = c.id
}
</script>
<template>
  <div>
    <div class="row items-center q-gutter-sm q-mb-sm">
      <q-btn-toggle v-model="who" no-caps unelevated dense toggle-color="primary" color="dark" :options="WHO.map((w) => ({ label: w.name + (state.conds[w.id].length ? ' · ' + state.conds[w.id].length : ''), value: w.id }))" />
      <q-space /><q-input v-model="q" dense outlined clearable placeholder="Filter" style="width:150px"><template #prepend><q-icon name="search" /></template></q-input>
    </div>
    <div v-if="focus" class="cc-card q-mb-sm"><div class="row items-center"><div class="text-subtitle1 text-weight-bold col">{{ BY_ID[focus].name }}</div><q-btn flat round dense icon="close" @click="focus = null" /></div>
      <CondDetail :who="who" :c="applied(focus)[0] || { id: focus, value: 1 }" /></div>
    <template v-for="g in tiles" :key="g.label">
      <div class="cc-label q-mt-sm">{{ g.label }}</div>
      <div class="ep-board">
        <div v-for="c in g.items" :key="g.label + c.id" class="ep-tile" :class="{ 'ep-tile--on': applied(c.id).length, 'ep-tile--via': !applied(c.id).length && via(c.id) }" :style="applied(c.id).length ? { background: condColor(applied(c.id)[0]), borderColor: condColor(applied(c.id)[0]) } : via(c.id) ? { borderColor: condColor(c) } : {}" @click="tap(c)" @mouseenter="hover(c.id)" @mouseleave="hover(null)">
          <div class="row items-center no-wrap"><b class="col ellipsis">{{ c.name }}</b><q-btn flat round dense size="xs" icon="info_outline" @click.stop="focus = c.id" /></div>
          <div class="text-caption ellipsis" style="opacity:.75">{{ applied(c.id).length && c.detail ? applied(c.id).map((x) => x.detail).join(', ') : via(c.id) && !applied(c.id).length ? 'via ' + via(c.id) : SUMMARY[c.id] || 'Rules text only' }}</div>
          <div v-if="c.valued && applied(c.id).length" class="row items-center no-wrap q-mt-xs" @click.stop>
            <q-btn class="cc-step" dense size="sm" icon="remove" @click="stepCond(who, applied(c.id)[0], -1)" /><div class="text-h6 text-center col">{{ applied(c.id)[0].value }}</div><q-btn class="cc-step" dense size="sm" icon="add" :disable="applied(c.id)[0].value >= c.max" @click="stepCond(who, applied(c.id)[0], 1)" />
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
