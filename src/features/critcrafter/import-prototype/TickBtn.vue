<script setup>
// PROTOTYPE (#698). Ticks one report row off.
import { ok } from './imp.js'
defineProps({ i: { type: Object, required: true } })
</script>
<template><q-btn flat round dense size="sm" icon="check" :color="i.done ? 'positive' : 'grey-6'" aria-label="Accept" :aria-pressed="i.done" @click.stop="ok(i)"><q-tooltip>{{ i.done ? 'Accepted' : 'Accept' }}</q-tooltip></q-btn></template>
