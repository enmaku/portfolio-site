<script setup>
// PROTOTYPE (#664). Trained skills, languages and skill increases. Skills show the rank ladder: what you have is filled, the
// step this choice would add is dashed (green once chosen), so a new training and an upgrade look different. Languages are a checklist.
// Ineligible rows stay hidden until asked for (site standard).
import { computed, ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import { skillOptions } from './build.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: [Array, String], default: null }, compact: Boolean })
const emit = defineEmits(['update:modelValue', 'done'])
const sl = computed(() => state.slots.find((s) => s.id === props.slotId))
const single = computed(() => sl.value.kind === 'skill')
const info = computed(() => skillOptions(sl.value))
const chosen = computed(() => (single.value ? (props.modelValue ? [props.modelValue] : []) : props.modelValue || []))
const q = ref(''); const showBad = ref(false)
const ladder = computed(() => sl.value.kind !== 'langs')
const STEPS = [[0, 'Untrained'], [2, 'Trained'], [4, 'Expert'], [6, 'Master'], [8, 'Legendary']]
const label = (name) => (props.compact ? name[0] : name)
// The one step this choice adds: none if it is ineligible, or if a doubled training only buys another pick elsewhere.
const step = (o) => (o.why ? null : single.value ? o.rank + 2 : o.rank ? null : 2)
const cell = (o, r) => (r === step(o) ? (chosen.value.includes(o.name) ? 'ep-rank--new' : 'ep-rank--can') : r === o.rank ? 'ep-rank--now' : r < o.rank ? 'ep-rank--past' : '')
const tag = (o) => (step(o) ? (o.rank ? 'Upgrade' : 'New') : !o.why && o.rank ? 'Extra pick' : '')
const rows = computed(() => info.value.options.filter((o) => o.name.toLowerCase().includes((q.value || '').toLowerCase()) && (showBad.value || !o.why || chosen.value.includes(o.name))))
function toggle(name) {
  if (single.value) return emit('update:modelValue', name)
  const now = chosen.value.filter((x) => info.value.options.some((o) => o.name === x && !o.why))
  const next = chosen.value.includes(name) ? now.filter((x) => x !== name) : info.value.count === 1 ? [name] : now.length < info.value.count ? [...now, name] : null
  if (next) emit('update:modelValue', next)
}
const good = computed(() => chosen.value.filter((x) => info.value.options.some((o) => o.name === x && !o.why)).length)
</script>
<template>
  <div v-if="sl" class="column no-wrap" style="height:100%">
    <div class="q-px-md q-pt-sm">
      <div v-for="n in info.notes" :key="n" class="text-caption text-grey-5">{{ n }}</div>
      <div v-if="!single" class="text-subtitle2" :class="good < info.count ? 'text-warning' : 'text-positive'">{{ good }} of {{ info.count }} chosen</div>
      <q-input v-model="q" dense outlined clearable placeholder="Search" class="q-mt-sm"><template #prepend><q-icon name="search" /></template></q-input>
      <q-toggle v-model="showBad" dense label="Show ineligible" class="q-mt-sm" />
    </div>
    <div v-if="ladder" class="ep-ranks q-px-md q-mt-sm text-caption text-grey-5" :class="{ 'ep-ranks--compact': compact }">
      <span></span><span v-for="[r, name] in STEPS" :key="r" class="text-center">{{ label(name) }}</span><span></span>
    </div>
    <q-scroll-area class="col q-mt-xs"><q-list dense>
      <q-item v-for="o in rows" :key="o.name" clickable v-ripple :class="{ 'ep-rankrow--on': ladder && chosen.includes(o.name) }" :active="!ladder && chosen.includes(o.name)" active-class="bg-primary text-white" @click="toggle(o.name)" @dblclick="single && emit('done')">
        <q-item-section v-if="ladder">
          <div class="ep-ranks" :class="{ 'ep-ranks--compact': compact }">
            <span :class="o.why && !chosen.includes(o.name) ? 'text-grey-6' : ''">{{ o.name }}</span>
            <span v-for="[r, name] in STEPS" :key="r" class="ep-rank" :class="cell(o, r)" :title="name"><template v-if="r === o.rank || r === step(o)">{{ label(name) }}</template></span>
            <span class="text-caption" :class="tag(o) === 'New' ? 'text-positive' : 'text-amber-5'">{{ tag(o) }}</span>
          </div>
          <q-item-label v-if="o.why || o.note" caption :class="o.why ? 'text-warning' : 'text-grey-5'">{{ o.why || o.note }}</q-item-label>
        </q-item-section>
        <template v-else>
          <q-item-section side><q-checkbox :model-value="chosen.includes(o.name)" dense @update:model-value="toggle(o.name)" /></q-item-section>
          <q-item-section :class="o.why && !chosen.includes(o.name) ? 'text-grey-6' : ''"><q-item-label>{{ o.name }}</q-item-label><q-item-label v-if="o.why" caption class="text-warning">{{ o.why }}</q-item-label></q-item-section>
        </template>
      </q-item>
    </q-list></q-scroll-area>
  </div>
</template>
