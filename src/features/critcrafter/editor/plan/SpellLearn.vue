<script setup>
// #669: choose the spells one level adds to a wizard's spellbook: cantrips and spells counted apart, the rank cap
// for that level, spells learned at other levels shown (and not offered again). v-model is the level's list of names.
import { computed, ref } from 'vue'
import { CATALOG, rl } from '../spells/spells.js'
import { state } from '../store/index.js'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
import { spellsWanted } from '../store/toy/learned.js'
const props = defineProps({ level: { type: Number, required: true }, modelValue: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])
const w = computed(() => spellsWanted(props.level))
const q = ref(''); const showHigh = ref(false)
const search = ref(null); const list = ref(null)
usePickerKeys({ search, list })
const elsewhere = computed(() => { const m = {}; for (const [L, v] of Object.entries(state.ch?.learned || {})) if (+L !== props.level) for (const n of v) m[n] = +L; for (const n of state.ch?.extraBook || []) m[n] = 'scroll'; return m })
const pool = computed(() => CATALOG.filter((c) => c.t.includes('arcane') && c.s !== 'focus' && (props.level === 1 || c.r > 0)))
const groups = computed(() => {
  const needle = q.value.trim().toLowerCase()
  const list = pool.value.filter((c) => (!needle || c.n.toLowerCase().includes(needle)) && (showHigh.value || c.r <= w.value.cap || props.modelValue.includes(c.n)))
  return [...new Set(list.map((c) => c.r))].sort((a, b) => a - b).map((r) => ({ r, items: list.filter((c) => c.r === r) }))
})
const picked = (r0) => props.modelValue.filter((n) => { const c = CATALOG.find((x) => x.n === n); return c && (r0 ? c.r === 0 : c.r > 0) }).length
function toggle(c) {
  if (elsewhere.value[c.n]) return
  const on = props.modelValue.includes(c.n)
  const full = c.r === 0 ? picked(true) >= w.value.cantrips : picked(false) >= w.value.spells
  if (!on && full) return
  emit('update:modelValue', on ? props.modelValue.filter((n) => n !== c.n) : [...props.modelValue, c.n])
}
</script>
<template>
  <div v-if="w" class="column no-wrap" style="height:100%">
    <div class="q-px-md q-pt-sm">
      <div class="text-grey-5">{{ level === 1 ? 'A new wizard\'s spellbook starts with cantrips and rank-1 spells (toy counts).' : `Each level adds two arcane spells to your spellbook, of rank ${w.cap} or lower.` }} Prepare them on the Spells tab.</div>
      <div class="row q-gutter-md q-mt-xs text-subtitle2">
        <span v-if="w.cantrips" :class="picked(true) < w.cantrips ? 'text-warning' : 'text-positive'">Cantrips {{ picked(true) }} of {{ w.cantrips }}</span>
        <span :class="picked(false) < w.spells ? 'text-warning' : 'text-positive'">Spells {{ picked(false) }} of {{ w.spells }}</span>
      </div>
      <div class="row items-center q-gutter-sm q-mt-xs no-wrap">
        <q-input ref="search" v-model="q" dense outlined clearable placeholder="Search spells" aria-label="Search spells" class="col"><template #prepend><q-icon name="search" /></template></q-input>
        <q-toggle v-model="showHigh" dense label="Show higher-rank" />
      </div>
    </div>
    <q-scroll-area class="col q-mt-xs"><div ref="list" v-roving role="listbox" aria-label="Spells" aria-multiselectable="true" class="q-px-md q-pb-md">
      <template v-for="g in groups" :key="g.r">
        <div class="cc-label q-mt-sm">{{ rl(g.r) }}<span v-if="g.r > w.cap" class="text-warning"> · above rank {{ w.cap }}</span></div>
        <q-list dense role="group" :aria-label="rl(g.r)">
          <q-item v-for="c in g.items" :key="c.n" dense :clickable="!elsewhere[c.n]" role="option" :aria-selected="modelValue.includes(c.n)" :aria-disabled="elsewhere[c.n] ? 'true' : undefined" @click="toggle(c)" :class="{ 'text-grey-6': elsewhere[c.n] }">
            <q-item-section avatar style="min-width:32px"><q-icon :name="modelValue.includes(c.n) || elsewhere[c.n] ? 'check_box' : 'check_box_outline_blank'" :color="elsewhere[c.n] ? 'grey-7' : modelValue.includes(c.n) ? 'primary' : 'grey-5'" /></q-item-section>
            <q-item-section><q-item-label>{{ c.n }}</q-item-label><q-item-label caption>{{ c.s }} · {{ c.t.join(', ') }}</q-item-label></q-item-section>
            <q-item-section side><span v-if="elsewhere[c.n]" class="text-caption">{{ elsewhere[c.n] === 'scroll' ? 'copied from a scroll' : `learned at level ${elsewhere[c.n]}` }}</span><span v-else-if="c.r > w.cap" class="text-caption text-warning">too high for level {{ level }}</span></q-item-section>
          </q-item>
        </q-list>
      </template>
    </div></q-scroll-area>
  </div>
  <div v-else class="q-pa-md text-grey-6">This class adds no spellbook spells.</div>
</template>
