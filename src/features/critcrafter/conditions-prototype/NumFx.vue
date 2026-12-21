<script setup>
// PROTOTYPE (#666). A number with its condition effects, plus (optionally) a crisp, unblurred outline of the digits drawn
// on top, so blur/fade/glow effects stay legible. `stroke` is the width in px (0 = off).
import { computed } from 'vue'
const props = defineProps({ fx: { type: Object, required: true }, stroke: { type: Number, default: 0 }, color: { type: String, default: '#000' } })
const KEEP = ['animation', 'display', 'fontStyle', 'fontWeight', 'letterSpacing', 'opacity']
const over = computed(() => {
  const o = { position: 'absolute', left: 0, top: 0, color: 'transparent', WebkitTextFillColor: 'transparent', WebkitTextStroke: `${props.stroke}px ${props.color}`, pointerEvents: 'none' }
  for (const k of KEEP) if (props.fx[k] !== undefined) o[k] = props.fx[k]
  return o
})
</script>
<template>
  <span style="position:relative;display:inline-block">
    <span :style="fx"><slot /></span>
    <span v-if="stroke > 0" aria-hidden="true" :style="over"><slot /></span>
  </span>
</template>
