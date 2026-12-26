<script setup>
// #669: add a Lore by any name, or pick a published one, in a step that trains skills. Lores the character already has aren't offered.
import { computed, ref } from 'vue'
import { loreName } from './lores.js'
const props = defineProps({
  lores: { type: Array, default: () => [] }, // the published ones, by name
  options: { type: Array, required: true }, // the step's skills, { name, why }
  label: { type: String, default: 'Add a Lore' },
  disable: Boolean,
})
const emit = defineEmits(['add'])
const listed = computed(() => new Set(props.options.map((o) => o.name)))
const shown = ref([])
function filter(val, update) { update(() => { const n = val.trim().toLowerCase(); shown.value = props.lores.filter((x) => !listed.value.has(x) && x.toLowerCase().includes(n)) }) }
function typed(val, done) { const name = loreName(val, [...listed.value, ...props.lores]); if (name && !listed.value.has(name)) done(name, 'add-unique') }
const field = ref(null)
function add(name) {
  if (!name) return
  emit('add', name)
  field.value.updateInputValue('', true)
  field.value.hidePopup()
}
</script>
<template>
  <q-select ref="field" :model-value="null" dense outlined use-input hide-selected fill-input input-debounce="0" new-value-mode="add-unique" :options="shown" :label="label" :disable="disable" @filter="filter" @new-value="typed" @update:model-value="add">
    <template #prepend><q-icon name="add" /></template>
    <template #no-option><q-item dense><q-item-section class="text-grey-5">Type a Lore and press Enter to add it</q-item-section></q-item></template>
  </q-select>
</template>
