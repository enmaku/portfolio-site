<script setup>
// (#663, #664). One pet choice as a panel inside the step dialog: list left, details right.
// Familiar abilities are a checklist with a count; eidolon boosts are the mobile flow's tap-to-highlight, exactly four.
// Used by layouts A and B; layout C edits in place in its builder instead.
import { computed, ref, watch } from 'vue'
import { petName } from '../store/index.js'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
import { choicesFor, setChoice } from './pets.js'
const row = computed(() => choicesFor(props.pet).find((r) => r.key === props.choice))
const props = defineProps({ pet: { type: String, required: true }, choice: { type: String, required: true } })
const emit = defineEmits(['next'])
const staged = ref(null)
let initial = 'null'
const q = ref('')
const focus = ref(null)
const search = ref(null); const list = ref(null)
usePickerKeys({ search, list })
const showBad = ref(false)
watch(row, (r) => {
  if (!r) return
  q.value = ''
  if (r.kind === 'multi' || r.kind === 'boosts') staged.value = [...(r.selected || [])]
  else staged.value = r.value ?? (r.kind === 'name' || r.kind === 'text' ? '' : null)
  focus.value = r.kind === 'single' ? staged.value : null
  initial = JSON.stringify(staged.value)
}, { immediate: true })
// Ineligible ones are hidden until "Show ineligible" (site standard); the current answer is always listed.
const isStaged = (n) => (Array.isArray(staged.value) ? staged.value.includes(n) : staged.value === n)
// Why an option doesn't fit; `needs` are options that have to be ticked beside it.
const whyNot = (o) => o.why || (o.needs && !o.needs.every(isStaged) ? o.needsWhy : '')
const opts = computed(() => (row.value?.options || []).filter((o) => o.name.toLowerCase().includes((q.value || '').toLowerCase()) && (showBad.value || !whyNot(o) || isStaged(o.name))))
const ineligible = computed(() => (row.value?.options || []).some(whyNot))
const cur = computed(() => (row.value?.options || []).find((o) => o.name === focus.value))
const groups = computed(() => [...new Set(opts.value.map((o) => o.group || ''))])
// An option that can be taken again (Skilled) is in the list once a take.
const takes = (n) => (Array.isArray(staged.value) ? staged.value.filter((x) => x === n).length : 0)
const takeAgain = (n) => { if (staged.value.length < row.value.count) staged.value.push(n) }
const takeLess = (n) => staged.value.splice(staged.value.lastIndexOf(n), 1)
function toggle(n) {
  if (staged.value.includes(n)) staged.value = staged.value.filter((x) => x !== n)
  else if (staged.value.length < row.value.count) staged.value.push(n)
  focus.value = n
}
// Called by the step dialog when leaving this step.
function apply() { if (row.value && row.value.kind !== 'info' && JSON.stringify(staged.value) !== initial) setChoice(row.value.pet, row.value.key, staged.value) }
function clear() { setChoice(row.value.pet, row.value.key, row.value.kind === 'multi' || row.value.kind === 'boosts' ? [] : null) }
const filled = computed(() => {
  const r = row.value
  if (!r || r.kind === 'info' || r.optional) return true
  if (JSON.stringify(staged.value) === initial) return r.status !== 'todo'
  return ['multi', 'boosts'].includes(r.kind) ? staged.value.length >= (r.count ?? 4) : !!staged.value
})
defineExpose({ filled, apply, clear, canClear: computed(() => !!row.value && !['name', 'info'].includes(row.value.kind) && !!row.value.value) })
</script>
<template>
  <div v-if="row" class="column no-wrap" style="height:100%">
      <q-card-section v-if="row.source" class="q-py-xs text-caption text-grey-5">From {{ row.source }}<template v-if="row.daily"> · chosen again at each day's preparations, like prepared spells</template></q-card-section>
      <q-card-section v-if="row.kind === 'name'"><q-input v-model="staged" dense outlined autofocus aria-label="Name" :placeholder="petName(row.pet)" @keyup.enter="emit('next')" /><div class="text-caption text-grey-5 q-mt-xs">Pathbuilder glues a companion's name to its kind; the editor keeps the name on its own and exports it the way Pathbuilder does.</div></q-card-section>
      <q-card-section v-else-if="row.kind === 'text'"><q-input v-model="staged" dense outlined autofocus :aria-label="row.label" :placeholder="row.label" @keyup.enter="emit('next')" /></q-card-section>
      <q-card-section v-else-if="row.kind === 'info'"><div>{{ row.value }}</div><div class="text-grey-5 q-mt-sm">{{ row.text }}</div></q-card-section>
      <q-card-section v-else-if="row.kind === 'boosts'">
        <div class="text-grey-5 q-mb-sm">Choose four different attributes. Each is +1 to the modifier; a modifier of +4 or more takes two boosts to rise.</div>
        <div class="row q-gutter-sm"><q-btn v-for="{ name: a } in row.options" :key="a" no-caps :outline="!staged.includes(a)" :color="staged.includes(a) ? 'primary' : 'grey-6'" :label="a" :aria-pressed="staged.includes(a)" @click="toggle(a)" /></div>
        <div class="q-mt-sm text-caption" :class="staged.length === 4 ? 'text-positive' : 'text-grey-5'">{{ staged.length }} of 4</div>
      </q-card-section>
      <template v-else>
        <div class="row items-center q-px-md q-pb-xs"><div class="col text-caption" :class="row.kind === 'multi' && staged.length < row.count ? 'text-warning' : 'text-grey-5'"><template v-if="row.kind === 'multi'">{{ staged.length }} of {{ row.count }} chosen</template></div>
          <q-toggle v-if="ineligible" v-model="showBad" dense size="sm" label="Show ineligible" class="q-mr-md text-caption" />
          <q-input ref="search" v-model="q" dense outlined clearable placeholder="Search" aria-label="Search" style="width:220px"><template #prepend><q-icon name="search" /></template></q-input></div>
        <q-separator />
        <div class="row col no-wrap" style="min-height:0">
          <q-scroll-area class="col-6" style="height:100%"><q-list ref="list" v-roving dense role="listbox" :aria-label="row.label" :aria-multiselectable="row.kind === 'multi'">
            <template v-for="g in groups" :key="g">
              <q-item-label v-if="g" header class="text-primary">{{ g === 'master' ? 'Master abilities' : 'Familiar abilities' }}</q-item-label>
              <q-item v-for="o in opts.filter((x) => (x.group || '') === g)" :key="o.name" clickable v-ripple role="option" :aria-selected="row.kind === 'multi' ? staged.includes(o.name) : staged === o.name" :active="row.kind === 'single' ? staged === o.name : focus === o.name" active-class="bg-primary text-white"
                @click="row.kind === 'multi' ? toggle(o.name) : (staged = o.name, focus = o.name)">
                <q-item-section v-if="row.kind === 'multi'" side><q-checkbox :model-value="staged.includes(o.name)" dense tabindex="-1" aria-hidden="true" style="pointer-events:none" /></q-item-section>
                <q-item-section>{{ o.name }}<q-item-label v-if="o.repeat && takes(o.name) > 1" caption>Taken {{ takes(o.name) }} times</q-item-label><q-item-label v-if="whyNot(o)" caption class="text-warning">{{ whyNot(o) }}</q-item-label></q-item-section>
              </q-item>
            </template>
          </q-list></q-scroll-area>
          <q-separator vertical />
          <q-scroll-area class="col-6" style="height:100%"><div class="q-pa-md">
            <template v-if="cur"><div class="text-h6">{{ cur.name }}</div><div class="text-grey-4 q-my-sm">{{ cur.fx }}</div>
              <div v-if="cur.repeat && takes(cur.name)" class="row items-center q-gutter-sm"><div>Taken {{ takes(cur.name) === 1 ? 'once' : `${takes(cur.name)} times` }}, each for another skill</div>
                <q-btn outline dense no-caps color="primary" label="Take again" :disable="staged.length >= row.count" @click="takeAgain(cur.name)" />
                <q-btn flat dense no-caps label="Take once less" :disable="takes(cur.name) < 2" @click="takeLess(cur.name)" /></div></template>
            <div v-else class="text-grey-6">Select an entry to see its details.</div>
          </div></q-scroll-area>
        </div>
      </template>
  </div>
</template>
