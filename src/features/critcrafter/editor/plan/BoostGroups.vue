<script setup>
// #664: one row of attribute buttons per boost source, with the resulting modifiers underneath.
import { computed } from 'vue'
import { ATTRS, sources, picked } from './boosts.js'
import { whoAt, scoresAt } from './build.js'
import { state } from '../store/index.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: Object, required: true } })
const emit = defineEmits(['update:modelValue'])
const sl = computed(() => state.slots.find((s) => s.id === props.slotId))
const list = computed(() => sources(sl.value, whoAt(sl.value.level), props.modelValue))
const chosen = (src) => picked(props.modelValue, src, list.value)
const scores = computed(() => scoresAt(state.slots.map((s) => (s.id === props.slotId ? { ...s, value: props.modelValue, retrains: [] } : s)), sl.value.level))
const mod = (n) => { const m = Math.floor((n - 10) / 2); return m >= 0 ? '+' + m : '' + m }
const blocked = (src, a) => !!src.not && chosen(list.value.find((s) => s.key === src.not)).includes(a)
function toggle(src, a) {
  const now = chosen(src)
  // With one pick, clicking another attribute moves the pick; with several, a full group has to have one removed first.
  const next = now.includes(a) ? now.filter((x) => x !== a) : src.count === 1 ? [a] : now.length < src.count ? [...now, a] : now
  emit('update:modelValue', { ...props.modelValue, [src.key]: next })
}
</script>
<template>
  <div>
    <div v-for="src in list" :key="src.key" class="q-mb-md">
      <div class="row items-baseline no-wrap">
        <div class="text-weight-bold col">{{ src.label }}</div>
        <div v-if="!src.missing" class="text-caption" :class="chosen(src).length < src.count ? 'text-warning' : 'text-grey-6'">{{ src.count ? chosen(src).length + ' / ' + src.count : 'fixed' }}</div>
      </div>
      <div v-if="src.missing" class="text-caption text-grey-6">{{ src.missing }}</div>
      <template v-else>
        <div v-if="src.note" class="text-caption text-grey-5">{{ src.note }}</div>
        <div class="row q-gutter-xs q-mt-none" role="group" :aria-label="src.label">
          <q-btn v-for="a in ATTRS.filter((x) => src.options.includes(x) || src.fixed.includes(x))" :key="a" dense no-caps unelevated class="q-px-sm" style="min-width:52px"
            :color="src.fixed.includes(a) || chosen(src).includes(a) ? 'primary' : 'grey-9'" :class="{ 'ep-preboost': src.fixed.includes(a) }" :label="a"
            :disable="blocked(src, a)" :aria-pressed="src.fixed.includes(a) || chosen(src).includes(a)" @click="!src.fixed.includes(a) && toggle(src, a)" />
        </div>
        <div v-if="src.flaw" class="text-caption text-negative q-mt-xs">Flaw: {{ src.flaw }}</div>
        <q-checkbox v-if="src.canAlt" dense size="sm" class="q-mt-xs" :model-value="!!modelValue.altAncestry" label="Two free boosts and no flaw instead" @update:model-value="(v) => emit('update:modelValue', { ...modelValue, altAncestry: v, anc: [] })" />
      </template>
    </div>
    <q-separator class="q-mb-sm" />
    <div class="cc-label">Attributes at level {{ sl.level }}</div>
    <div class="row no-wrap"><div v-for="a in ATTRS" :key="a" class="col text-center"><div class="text-caption text-grey-6">{{ a.toUpperCase() }}</div><div class="text-subtitle1 text-weight-bold">{{ mod(scores[a]) }}</div></div></div>
  </div>
</template>
