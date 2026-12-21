<script setup>
// PROTOTYPE (#664). Languages as pills in a search-first dropdown. Already-known ones are grey pills with no X; typing
// filters the list at once, and text that matches nothing exactly can be added as a custom language.
import { computed, ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import { skillOptions } from './build.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: Array, default: null } })
const emit = defineEmits(['update:modelValue'])
const info = computed(() => skillOptions(state.slots.find((s) => s.id === props.slotId)))
const known = computed(() => info.value.options.filter((o) => o.why).map((o) => o.name))
const chosen = computed(() => (props.modelValue || []).filter((x) => !known.value.includes(x)))
const full = computed(() => chosen.value.length >= info.value.count)
const q = ref('')
const options = computed(() => {
  if (full.value) return []
  const typed = q.value.trim()
  const low = typed.toLowerCase()
  const free = info.value.options.map((o) => o.name).filter((n) => !known.value.includes(n) && !chosen.value.includes(n))
  const list = free.filter((n) => n.toLowerCase().includes(low)).map((n) => ({ label: n, value: n }))
  const exists = [...known.value, ...chosen.value, ...free].some((n) => n.toLowerCase() === low)
  return typed && !exists ? [...list, { label: `Add custom: “${typed}”`, value: typed, custom: true }] : list
})
function filter(val, update) {
  update(() => { q.value = val }, (select) => { if (val && select.options.length) { select.setOptionIndex(-1); select.moveOptionSelection(1, true) } })
}
function set(v) {
  const next = v.filter((x) => !known.value.includes(x))
  if (next.length <= info.value.count || next.length < chosen.value.length) emit('update:modelValue', next)
}
const remove = (name) => emit('update:modelValue', chosen.value.filter((x) => x !== name))
const field = ref(null)
function added() { q.value = ''; field.value.updateInputValue('') }
</script>
<template>
  <div class="q-px-md q-pt-sm">
    <div v-for="n in info.notes" :key="n" class="text-caption text-grey-5">{{ n }}</div>
    <div class="text-subtitle2 q-mb-sm" :class="chosen.length < info.count ? 'text-warning' : 'text-positive'">{{ chosen.length }} of {{ info.count }} chosen</div>
    <q-select ref="field" :model-value="[...known, ...chosen]" :options="options" multiple use-input autofocus outlined dense emit-value map-options input-debounce="0" label="Add a language" @filter="filter" @update:model-value="set" @add="added">
      <template #selected-item="{ opt }">
        <q-chip dense :removable="!known.includes(opt.value ?? opt)" :color="known.includes(opt.value ?? opt) ? 'grey-9' : 'primary'" :text-color="known.includes(opt.value ?? opt) ? 'grey-5' : 'white'" @remove="remove(opt.value ?? opt)">{{ opt.value ?? opt }}</q-chip>
      </template>
      <template #option="{ opt, itemProps }">
        <q-item v-bind="itemProps" dense><q-item-section :class="{ 'text-amber-5': opt.custom }">{{ opt.label }}</q-item-section></q-item>
      </template>
      <template #no-option><q-item dense><q-item-section class="text-grey-5">{{ full ? 'No picks left' : 'No matches' }}</q-item-section></q-item></template>
    </q-select>
  </div>
</template>
