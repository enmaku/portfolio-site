<script setup>
// #667: one affected number. With one condition behind it, it takes that condition's colour and effect (#666). With several
// it cycles through them, each in its own colour and effect; with Steady condition colours it keeps the colour of the one changing
// it most, with a count. A changed number has a thin dotted underline (#713). Its tooltip, on hover or on focus of the control it
// sits in, lists the conditions, non-stacking ones struck through, and screen readers hear them. #878: a number a custom modifier
// changed wears a mark beside it, so the change is not colour alone.
// #1034: a number with situational lines wears an asterisk, and hovering anywhere on the control it sits in lists them, each
// saying when it applies. Nothing switches them on, and the number doesn't count them.
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { fmt } from '../store/index.js'
import { condColor } from './conditions.js'
import { condStyle } from './condUi.js'
import { fxFor, FX } from './condFx.js'
import { tick, CYCLE_MS } from './cycleClock.js'
import { steady } from './steady.js'
const props = defineProps({ row: { type: Object, default: null } })
// One entry per condition behind the number, non-stacking losers included.
const behind = computed(() => {
  const out = []
  for (const l of props.row?.lines || []) {
    if (!l.cond || out.some((x) => x.id === l.cond)) continue
    out.push({ id: l.cond, color: condColor({ id: l.cond }), label: l.label, v: l.v, struck: !!l.struck })
  }
  return out
})
const heard = computed(() => behind.value.map((b) => `${b.label} ${fmt(b.v)}${b.struck ? ", doesn't stack" : ''}`).join(', '))
// #878: a custom modifier is one of the row's own lines.
const custom = computed(() => !!props.row?.custom)
const situational = computed(() => props.row?.situational || [])
// Every state is its own layer in the same spot and only the layers' opacity moves, so effects that CSS cannot interpolate
// (gradients, weight, underlines) cross-fade like colour does.
const layers = computed(() => (!steady.value && behind.value.length > 1 ? behind.value.map((b) => ({ id: b.id, style: { display: 'inline-block', ...fxFor(FX[b.id] || [], b.color).num } })) : []))
const still = computed(() => (steady.value ? { ...condStyle(props.row), animation: 'none' } : condStyle(props.row)))
const fade = { transition: `opacity ${CYCLE_MS / 2}ms ease-in-out` }

// The number sits inside a button or row, which is what takes the focus.
const root = ref(null)
const tip = ref(null)
const show = (e) => { if (e.target.matches(':focus-visible')) tip.value?.show() }
const hide = () => tip.value?.hide()
let host = null
// The whole item answers the pointer, not only its digits.
const item = ref(true)
onMounted(() => {
  item.value = root.value.closest('button, [role="button"]') || true
  host = root.value.closest('button, [role="button"], [tabindex]')
  host?.addEventListener('focus', show)
  host?.addEventListener('blur', hide)
})
onBeforeUnmount(() => { host?.removeEventListener('focus', show); host?.removeEventListener('blur', hide) })
</script>
<template>
  <span ref="root" style="position:relative;display:inline-block" :class="{ 'ep-changed': row?.condDelta }">
    <span v-if="layers.length" class="ep-cycle">
      <span v-for="(l, i) in layers" :key="l.id" :aria-hidden="i > 0 ? 'true' : undefined" :style="{ ...fade, opacity: i === tick % layers.length ? 1 : 0 }"><span :style="l.style"><slot /></span></span>
    </span>
    <span v-else :style="still"><slot /></span>
    <sup v-if="steady && behind.length > 1" class="ep-count" aria-hidden="true">{{ behind.length }}</sup>
    <span v-if="custom" class="ep-mod"><q-icon name="tune" size="max(11px, .45em)" /></span>
    <sup v-if="situational.length" class="ep-sit" aria-hidden="true">*</sup>
    <span v-if="situational.length" class="ep-sr">, situational: {{ situational.map((s) => s.label).join('; ') }}</span>
    <span v-if="behind.length" class="ep-sr">, conditions: {{ heard }}</span>
    <span v-if="custom" class="ep-sr">, custom modifier</span>
    <q-tooltip v-if="behind.length || custom || situational.length" ref="tip" :target="item" class="bg-grey-10 text-body2" max-width="420px">
      <div v-if="custom" class="text-info">Custom modifier</div>
      <div v-for="b in behind" :key="b.id" :style="{ color: b.color, textDecoration: b.struck ? 'line-through' : 'none' }">{{ fmt(b.v) }} {{ b.label }}</div>
      <div v-if="situational.length" class="text-grey-5">
        <div class="cc-label">Situational, not included</div>
        <div v-for="(s, i) in situational" :key="i">{{ s.label }}</div>
      </div>
    </q-tooltip>
  </span>
</template>
<style scoped>
/* Stacked layers. plus-lighter adds them, so a half-way cross-fade is as bright as either end instead of dipping. */
.ep-cycle { display: inline-grid; isolation: isolate; vertical-align: bottom; }
.ep-cycle > span { grid-area: 1 / 1; mix-blend-mode: plus-lighter; }
.ep-changed { border-bottom: 1px dotted currentColor; }
.ep-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ep-sit { margin-left: 1px; line-height: 0; }
.ep-count { font-size: max(9px, .45em); margin-left: 1px; line-height: 0; }
/* #878: the mark a custom modifier leaves on a number, sized to it and in its colour; the words are the tooltip's and the screen
   reader's, so the change never rests on colour. */
.ep-mod { margin-left: .12em; vertical-align: middle; }
</style>
