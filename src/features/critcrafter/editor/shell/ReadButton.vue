<script setup>
// Opens RulesDialog on an entry: `of` is its id, or { category, name }. Not there for what the rules don't have.
import { computed } from 'vue'
import { state, view } from '../store/index.js'
import { rulesText } from '../store/rulesText.js'
const props = defineProps({ of: { type: [String, Object], required: true }, name: { type: String, required: true } })
const found = computed(() => !!view.value && !!rulesText(view.value, props.of))
</script>
<template>
  <q-btn v-if="found" dense flat round size="sm" icon="menu_book" :aria-label="`Read ${props.name}`" @click.stop="state.reading = props.of" @keyup.enter.stop @keyup.space.stop><q-tooltip>Rules</q-tooltip></q-btn>
</template>
