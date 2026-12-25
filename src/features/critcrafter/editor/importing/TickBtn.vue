<script setup>
// #698: ticks one report row off.
import { ok } from './imp.js'
defineProps({ i: { type: Object, required: true } })
</script>
<template><q-btn flat round dense size="sm" icon="check" :color="i.done ? 'positive' : 'grey-6'" :aria-label="`Accept ${i.title}`" :aria-pressed="i.done" @click.stop="ok(i)" @keyup.stop><q-tooltip>{{ i.done ? 'Accepted' : 'Accept' }}</q-tooltip></q-btn></template>
