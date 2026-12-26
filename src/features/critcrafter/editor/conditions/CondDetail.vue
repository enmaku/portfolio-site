<script setup>
// #666: what an applied condition is and does right now: rules text, what it brings along, the numbers it changes.
import { computed } from 'vue'
import { BY_ID, resolveConditions, condColor, condText, onColor } from './conditions.js'
import { affectedBy } from './condActions.js'
import { state, fmt } from '../store/index.js'
const props = defineProps({ who: { type: String, required: true }, c: { type: Object, required: true } })
const d = computed(() => BY_ID[props.c.id])
const implied = computed(() => resolveConditions([props.c]).filter((x) => x.from).map((x) => BY_ID[x.id].name + (x.value ? ' ' + x.value : '')))
const active = computed(() => resolveConditions(state.conds[props.who]).find((x) => x.id === props.c.id && !x.from))
const all = computed(() => affectedBy(props.who, props.c.id))
const hits = computed(() => all.value.filter((h) => h.delta))
const beaten = computed(() => all.value.filter((h) => h.outweighed))
import ChipBtn from '../a11y/ChipBtn.vue'
</script>
<template>
  <div>
    <div v-if="implied.length" class="text-caption q-mb-xs">Includes: <b>{{ implied.join(', ') }}</b></div>
    <div v-if="active?.suppressedBy" class="text-caption text-warning q-mb-xs">No effect while {{ active.suppressedBy.toLowerCase() }}</div>
    <div class="text-body2 text-grey-4">{{ condText(c.id) }}</div>
    <div v-if="hits.length" class="q-mt-sm">
      <div class="cc-label">Changes now</div>
      <div class="row q-gutter-xs">
        <ChipBtn v-for="h in hits" :key="h.key" dense square :style="{ background: condColor(c), color: onColor(condColor(c)) }" @click="state.inspect = h.key">{{ h.label }} {{ h.flat ? h.value : fmt(h.value) }}<span class="q-ml-xs" style="opacity:.8">({{ fmt(h.delta) }})</span></ChipBtn>
      </div>
    </div>
    <div v-if="beaten.length" class="text-caption text-grey-5 q-mt-sm">Outweighed, doesn't stack ({{ [...new Set(beaten.map((b) => b.beatenBy))].join(', ') }} is worse): {{ beaten.map((b) => b.label).join(', ') }}</div>
    <div v-else-if="!hits.length && d.fx" class="text-caption text-grey-6 q-mt-sm">No number changes{{ active?.suppressedBy ? '' : ': another condition of the same type is already worse' }}.</div>
    <div v-else-if="!hits.length && !d.implies" class="text-caption text-grey-6 q-mt-sm">Rules text only: CritCrafter changes no numbers for it.</div>
    <div class="text-caption text-grey-7 q-mt-xs">Player Core (ORC)</div>
  </div>
</template>
