<script setup>
// PROTOTYPE, THROWAWAY (#667). One affected number. Four takes on "several conditions on the same number", picked with
// ?multi=A|B|C|D|E. A number with only one condition looks the same in all of them (colour + effect, as decided in #666).
import { computed } from 'vue'
import { state, fmt } from '../editor-prototype/store.js'
import { condColor } from './conditions.js'
import { condStyle } from './condUi.js'
import { fxFor, fxChoice } from './condFx.js'
import { tick } from './cycleClock.js'
const props = defineProps({ row: { type: Object, default: null } })
// One entry per condition behind the number. Non-stacking losers count only when the switcher says so.
const behind = computed(() => {
  const out = []
  for (const l of props.row?.lines || []) {
    if (!l.cond || (l.struck && !state.multiOpts.losers) || out.some((x) => x.id === l.cond)) continue
    out.push({ id: l.cond, color: condColor({ id: l.cond }), label: l.label, v: l.v, struck: !!l.struck })
  }
  return out
})
const many = computed(() => behind.value.length > 1)
// B: hard bands (or a blend) across the glyphs. The stops sit inside 20-80% because that is where the digits are.
function split(colors) {
  const dir = state.multiOpts.split
  if (dir === 'blend') return `linear-gradient(180deg, ${colors.map((c, i) => `${c} ${25 + (50 * i) / (colors.length - 1)}%`).join(', ')})`
  const [from, span, angle] = dir === 'diagonal' ? [25, 50, 135] : [20, 60, 180]
  const w = span / colors.length
  return `linear-gradient(${angle}deg, ${colors.map((c, i) => `${c} ${i ? from + w * i : 0}% ${i === colors.length - 1 ? 100 : from + w * (i + 1)}%`).join(', ')})`
}
const style = computed(() => {
  if (!many.value) return condStyle(props.row)
  if (state.multi === 'B') {
    return { display: 'inline-block', background: split(behind.value.map((b) => b.color)), WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent' }
  }
  if (state.multi === 'D') return { color: '#fff', textDecoration: 'underline dotted', textDecorationThickness: '2px', textUnderlineOffset: '4px' }
  return condStyle(props.row)
})
// E: each condition's own colour and effect in turn. Every state is its own layer in the same spot and only the layers'
// opacity moves, so effects that CSS cannot interpolate (gradients, weight, underlines) cross-fade like colour does.
const layers = computed(() => (state.multi === 'E' && many.value ? behind.value.map((b) => ({ id: b.id, style: { display: 'inline-block', ...fxFor(fxChoice[b.id] || [], b.color).num } })) : []))
const fadeStyle = computed(() => {
  const { blend, ms } = state.multiOpts
  if (blend === 'snap') return { transition: 'none' }
  return { transition: blend === 'flow' ? `opacity ${ms}ms linear` : `opacity ${ms / 2}ms ease-in-out` }
})
const dots = computed(() => (state.multi === 'C' && many.value ? behind.value : []))
const situational = computed(() => state.multiOpts.situational && props.row?.situational?.length)
</script>
<template>
  <span style="position:relative;display:inline-block">
    <span v-if="layers.length" class="ep-cycle">
      <span v-for="(l, i) in layers" :key="l.id" :style="{ ...fadeStyle, opacity: i === tick % layers.length ? 1 : 0 }"><span :style="l.style"><slot /></span></span>
    </span>
    <span v-else :style="style"><slot /></span>
    <span v-if="dots.length" class="ep-dots"><i v-for="d in dots" :key="d.id" :style="d.struck ? { boxShadow: `inset 0 0 0 1.5px ${d.color}` } : { background: d.color }" /></span>
    <sup v-if="situational" class="ep-sit">*</sup>
    <q-tooltip v-if="state.multiOpts.tip && (behind.length || situational)" class="bg-grey-10 text-body2">
      <div v-for="b in behind" :key="b.id" :style="{ color: b.color, textDecoration: b.struck ? 'line-through' : 'none' }">{{ fmt(b.v) }} {{ b.label }}</div>
      <div v-for="(s, i) in row.situational" :key="i" class="text-grey-5">{{ s.label }}</div>
    </q-tooltip>
  </span>
</template>
<style scoped>
/* Stacked layers. plus-lighter adds them, so a half-way cross-fade is as bright as either end instead of dipping. */
.ep-cycle { display: inline-grid; isolation: isolate; vertical-align: bottom; }
.ep-cycle > span { grid-area: 1 / 1; mix-blend-mode: plus-lighter; }
.ep-dots { position: absolute; left: 100%; top: 50%; transform: translateY(-50%); margin-left: 2px; display: flex; flex-direction: column; flex-wrap: wrap; align-content: flex-start; gap: 2px; max-height: 22px; }
.ep-dots i { width: 6px; height: 6px; border-radius: 50%; display: block; }
.ep-sit { position: absolute; left: 100%; top: -2px; margin-left: 9px; font-size: 12px; line-height: 1; color: #bdbdbd; }
</style>
