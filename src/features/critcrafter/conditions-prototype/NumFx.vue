<script setup>
// PROTOTYPE (#666). Text with its condition effects, plus (optionally) a crisp copy on top: solid fill, outline outside the
// glyph only (paint-order stroke-then-fill, so the outline's inner half and the font's overlapping contours are hidden).
// `stroke` is the visible outline width in px (0 = off).
import { computed } from 'vue'
const props = defineProps({ fx: { type: Object, default: () => ({}) }, stroke: { type: Number, default: 0 }, color: { type: String, default: '#000' }, fill: { type: String, default: '' } })
const KEEP = ['animation', 'display', 'fontStyle', 'fontWeight', 'letterSpacing', 'opacity']
const solid = (c) => (c && c !== 'transparent' && !String(c).includes('gradient') ? c : '')
const over = computed(() => {
  const f = solid(props.fx.color) || props.fill || '#1b1b1b'
  const o = { position: 'absolute', left: 0, top: 0, color: f, WebkitTextFillColor: f, WebkitTextStroke: `${props.stroke * 2}px ${props.color}`, paintOrder: 'stroke fill', pointerEvents: 'none' }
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
