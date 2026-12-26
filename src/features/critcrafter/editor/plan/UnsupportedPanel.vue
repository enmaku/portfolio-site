<script setup>
// #797: an Unsupported entry's step. It can be deleted, not changed.
import { computed } from 'vue'
import { state, removePicks } from '../store/index.js'
const props = defineProps({ id: { type: String, required: true } })
const sl = computed(() => state.slots.find((s) => s.id === props.id))
defineExpose({ filled: true, apply: () => {}, clear: () => removePicks([sl.value]), canClear: computed(() => !!sl.value) })
</script>
<template>
  <div v-if="sl" class="q-pa-md q-mx-auto" style="max-width:620px">
    <div class="text-h6 text-info"><q-icon name="extension" class="q-mr-sm" />{{ sl.text }}</div>
    <div class="text-grey-5">Unsupported entry, kept by name as it was imported. It can't be edited, and CritCrafter has no numbers for it.</div>
  </div>
</template>
