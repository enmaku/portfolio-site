<script setup>
// PROTOTYPE (#669). Name and the other character details (the fields Pathbuilder's export carries, plus a few free-text ones).
import { DETAIL_FIELDS } from './choices.js'
const props = defineProps({ modelValue: { type: Object, required: true }, dense: Boolean })
const emit = defineEmits(['update:modelValue'])
const set = (k, v) => emit('update:modelValue', { ...props.modelValue, [k]: v ?? '' })
const LONG = ['appearance', 'personality', 'notes']
</script>
<template>
  <div class="row q-col-gutter-sm">
    <div v-for="[k, label] in DETAIL_FIELDS" :key="k" :class="k === 'name' || LONG.includes(k) ? 'col-12' : 'col-6'">
      <q-input :model-value="modelValue[k]" :label="label" dense outlined :autofocus="k === 'name' && !modelValue.name" :type="LONG.includes(k) ? 'textarea' : 'text'" :autogrow="LONG.includes(k)" :input-class="k === 'name' ? 'text-h6' : ''" @update:model-value="set(k, $event)" />
    </div>
  </div>
</template>
