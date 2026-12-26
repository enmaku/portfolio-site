<script setup>
// #669: name and the other character details (the fields Pathbuilder's export carries, plus a few free-text ones).
import { ref } from 'vue'
import { DETAIL_FIELDS } from './details.js'
import { deity } from '../store/plan.js'
const props = defineProps({ modelValue: { type: Object, required: true }, dense: Boolean })
const emit = defineEmits(['update:modelValue'])
const set = (k, v) => emit('update:modelValue', { ...props.modelValue, [k]: v ?? '' })
const LONG = ['appearance', 'personality', 'notes']
// A deity is picked from the list; one that isn't there can still be typed, though nothing is checked against it.
const deities = ref([])
const filterDeities = (q, update) => update(() => { deities.value = deity.value.names.filter((n) => n.toLowerCase().includes(q.toLowerCase())) })
const nameDeity = (text, done) => done(deity.value.names.find((n) => n.toLowerCase() === text.trim().toLowerCase()) || text.trim())
</script>
<template>
  <div class="row q-col-gutter-sm">
    <div v-for="[k, label] in DETAIL_FIELDS" :key="k" :class="k === 'name' || LONG.includes(k) ? 'col-12' : 'col-6'">
      <q-input v-if="k === 'deity' && deity.fromClass" :model-value="deity.fromClass" label="Deity (from your class)" dense outlined readonly />
      <q-select v-else-if="k === 'deity'" :model-value="modelValue[k] || null" :label="label" dense outlined clearable use-input fill-input hide-selected input-debounce="0" new-value-mode="add-unique" :options="deities" @filter="filterDeities" @new-value="nameDeity" @update:model-value="set(k, $event)" />
      <q-input v-else :model-value="modelValue[k]" :label="label" dense outlined :autofocus="k === 'name' && !modelValue.name" :type="LONG.includes(k) ? 'textarea' : 'text'" :autogrow="LONG.includes(k)" :input-class="k === 'name' ? 'text-h6' : ''" @update:model-value="set(k, $event)" />
    </div>
  </div>
</template>
