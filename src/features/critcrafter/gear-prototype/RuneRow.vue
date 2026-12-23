<script setup>
// PROTOTYPE (#668). An item's runes as pills: potency, striking / resilient, then one pill per property slot. Each pill opens
// the rune picker. Under automatic bonus progression the fundamental runes don't exist: a caption says what ABP gives.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { RUNES, abpAt } from './gearData.js'
import { gs, runeKind, propSlots } from './gear.js'
const props = defineProps({ it: { type: Object, required: true }, dense: Boolean })
const k = computed(() => runeKind(props.it))
const slots = computed(() => propSlots(props.it))
const abp = computed(() => abpAt(state.level))
const open = (slot, idx) => { gs.runePick = { uid: props.it.uid, slot, idx } }
</script>
<template>
  <div v-if="k" class="row items-center q-gutter-xs">
    <template v-if="!state.abp">
      <q-chip dense clickable :outline="!it.runes.pot" :color="it.runes.pot ? 'blue-grey-7' : undefined" text-color="white" icon="auto_awesome" @click.stop="open('pot')">{{ it.runes.pot ? '+' + it.runes.pot + ' potency' : 'Potency' }}</q-chip>
      <q-chip dense clickable :outline="!it.runes.str" :color="it.runes.str ? 'blue-grey-7' : undefined" text-color="white" @click.stop="open('str')">{{ it.runes.str ? RUNES[k].str[it.runes.str].name : k === 'weapon' ? 'Striking' : 'Resilient' }}</q-chip>
    </template>
    <span v-else class="text-caption text-teal-3 q-mr-xs"><q-icon name="trending_up" /> ABP: {{ k === 'weapon' ? `+${abp.atk} attack, ${abp.dice} dice` : `+${abp.def} AC, +${abp.save} saves` }}</span>
    <q-chip v-for="(r, i) in it.runes.props" :key="r + i" dense clickable color="deep-purple-5" text-color="white" @click.stop="open('props', i)">{{ r }}</q-chip>
    <q-chip v-for="i in Math.max(0, slots - it.runes.props.length)" :key="'e' + i" dense clickable outline icon="add" @click.stop="open('props')">Property rune</q-chip>
    <q-chip v-for="(r, i) in it.runes.props.slice(slots)" :key="'x' + i" dense color="warning" text-color="black" icon="warning">{{ r }} has no slot<q-tooltip>Each potency rune gives one property rune slot. Kept, but it does nothing until there is a slot.</q-tooltip></q-chip>
    <span v-if="!slots && !it.runes.props.length && !dense" class="text-caption text-grey-6">{{ state.abp ? 'Property rune slots come with attack or defense potency.' : 'A potency rune gives a property rune slot.' }}</span>
  </div>
</template>
