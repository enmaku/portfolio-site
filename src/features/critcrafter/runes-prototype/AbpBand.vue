<script setup>
// PROTOTYPE (#673). Under automatic bonus progression the fundamental runes give nothing: this band says what ABP gives at
// this level instead, and lists the item's real fundamental runes as set aside (kept on the item and in the native format,
// not counted; Pathbuilder's export writes the ABP values, #680).
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { abpAt } from '../gear-prototype/gearData.js'
import { kindOf, fundName } from './runeRules.js'
const props = defineProps({ it: { type: Object, required: true } })
const k = computed(() => kindOf(props.it))
const a = computed(() => abpAt(state.level))
const gives = computed(() => (k.value === 'weapon'
  ? [a.value.atk ? `+${a.value.atk} attack potency` : 'no attack potency yet (level 2)', a.value.dice > 1 ? `${a.value.dice} damage dice` : 'no devastating attacks yet (level 4)']
  : [a.value.def ? `+${a.value.def} defense potency` : 'no defense potency yet (level 5)', a.value.save ? `+${a.value.save} save potency` : 'no save potency yet (level 8)']))
const aside = computed(() => [['pot', props.it.runes?.pot], ['str', props.it.runes?.str]].filter(([, v]) => v).map(([s, v]) => fundName(k.value, s, v)))
</script>
<template>
  <div class="rn-abp q-pa-sm">
    <div class="row items-center no-wrap text-teal-3"><q-icon name="trending_up" class="q-mr-xs" /><b>Automatic bonus progression</b><span class="q-ml-xs text-grey-5">· level {{ state.level }}</span></div>
    <div class="text-body2">{{ gives.join(' · ') }}</div>
    <div v-if="aside.length" class="text-caption text-grey-5 q-mt-xs">Set aside: <span v-for="(n, i) in aside" :key="n"><span class="ep-struck">{{ n }}</span>{{ i < aside.length - 1 ? ', ' : '' }}</span>. Automatic bonus progression replaces fundamental runes; they stay on the item.</div>
  </div>
</template>
<style scoped>
.rn-abp { border: 1px solid rgba(77,182,172,.45); background: rgba(0,150,136,.1); border-radius: 8px; }
</style>
