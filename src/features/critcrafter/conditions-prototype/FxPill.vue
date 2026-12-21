<script setup>
// PROTOTYPE (#666). A swatch pill whose text can carry the crisp outline. With the outline on, the pill's own effects
// (blur, glow, fade, ...) move to a background layer, so they don't blur the lettering.
import { computed } from 'vue'
import NumFx from './NumFx.vue'
const props = defineProps({ fx: { type: Object, required: true }, label: String, valued: Boolean, icon: String, stroke: { type: Number, default: 0 }, strokeColor: { type: String, default: '#000' } })
const TEXT_KEYS = ['paddingRight', 'fontStyle', 'color']
const split = computed(() => {
  if (!(props.stroke > 0)) return { outer: props.fx.pill, bg: null }
  const outer = { position: 'relative', background: 'transparent', boxShadow: 'none', overflow: 'visible' }
  const bg = { ...props.fx.pill, position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }
  for (const k of TEXT_KEYS) if (props.fx.pill[k] !== undefined) outer[k] = props.fx.pill[k]
  delete bg.paddingRight
  return { outer, bg }
})
const fill = computed(() => props.fx.pill.color || '#1b1b1b')
</script>
<template>
  <div class="ep-pill row no-wrap items-stretch" :class="fx.cls.pill" :style="split.outer">
    <span v-if="split.bg" :style="split.bg" />
    <button v-if="valued" type="button" class="ep-pill__step" style="position:relative;z-index:1"><NumFx :stroke="stroke" :color="strokeColor" :fill="fill">−</NumFx></button>
    <button type="button" class="ep-pill__name" style="position:relative;z-index:1"><q-icon v-if="icon" :name="icon" size="16px" class="q-mr-xs" /><NumFx :fx="fx.name" :stroke="stroke" :color="strokeColor" :fill="fill"><b>{{ label }}</b></NumFx></button>
    <button v-if="valued" type="button" class="ep-pill__step" style="position:relative;z-index:1"><NumFx :stroke="stroke" :color="strokeColor" :fill="fill">+</NumFx></button>
  </div>
</template>
