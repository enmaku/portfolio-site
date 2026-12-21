<script setup>
// PROTOTYPE (#664). Trained skills, languages and skill increases: what you already have, what can still be chosen.
// Ineligible rows stay hidden until asked for (site standard).
import { computed, ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import { skillOptions } from './build.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: [Array, String], default: null } })
const emit = defineEmits(['update:modelValue', 'done'])
const sl = computed(() => state.slots.find((s) => s.id === props.slotId))
const single = computed(() => sl.value.kind === 'skill')
const info = computed(() => skillOptions(sl.value))
const chosen = computed(() => (single.value ? (props.modelValue ? [props.modelValue] : []) : props.modelValue || []))
const q = ref(''); const showBad = ref(false)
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
    <q-scroll-area class="col q-mt-sm"><q-list dense>
      <q-item v-for="o in rows" :key="o.name" clickable v-ripple :active="chosen.includes(o.name)" active-class="bg-primary text-white" @click="toggle(o.name)" @dblclick="single && emit('done')">
        <q-item-section v-if="!single" side><q-checkbox :model-value="chosen.includes(o.name)" dense @update:model-value="toggle(o.name)" /></q-item-section>
        <q-item-section :class="o.why && !chosen.includes(o.name) ? 'text-grey-6' : ''"><q-item-label>{{ o.name }}</q-item-label><q-item-label v-if="o.why" caption class="text-warning">{{ o.why }}</q-item-label></q-item-section>
        <q-item-section v-if="o.note" side class="text-caption text-grey-5">{{ o.note }}</q-item-section>
      </q-item>
    </q-list></q-scroll-area>
  </div>
</template>
