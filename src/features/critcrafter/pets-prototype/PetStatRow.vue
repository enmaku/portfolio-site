<script setup>
// PROTOTYPE (#663). A pet's numbers in one row: HP (tap for the keypad; an eidolon opens the character's), AC, saves,
// Perception, its main Strike or skill. Every number opens its Breakdown. Followers have none.
import CondNum from '../conditions-prototype/CondNum.vue'
import { state, fmt, inspect } from '../editor-prototype/store.js'
import { hpOf } from '../conditions-prototype/condActions.js'
defineProps({ p: { type: Object, required: true }, compact: Boolean })
const STATS = [['ac', 'AC', true], ['fort', 'Fort'], ['ref', 'Ref'], ['will', 'Will'], ['perc', 'Perc'], ['atk', null]]
function openHp(p) { state.hpWho = p.sharedHp ? 'self' : p.id; state.hpDialog = true }
</script>
<template>
  <div v-if="p.st" class="row no-wrap items-center" :class="compact ? 'q-gutter-x-xs' : 'q-gutter-x-sm'">
    <div data-play class="cursor-pointer text-center" :style="compact ? 'min-width:64px' : 'min-width:84px'" @click="openHp(p)">
      <div class="text-caption text-grey-6">{{ p.sharedHp ? 'HP (shared)' : 'HP' }}</div>
      <div :class="compact ? 'text-subtitle2' : 'text-subtitle1 text-weight-bold'"><span :class="{ 'text-red-3': hpOf(p.sharedHp ? 'self' : p.id).cur === 0 }">{{ hpOf(p.sharedHp ? 'self' : p.id).cur }}</span><span class="text-grey-5">/<CondNum :row="p.hp">{{ p.hp.value }}</CondNum></span></div>
      <q-tooltip>{{ p.sharedHp ? 'An eidolon shares its summoner\'s Hit Points: tap for the keypad' : 'Tap to change HP' }}</q-tooltip>
    </div>
    <q-separator vertical inset />
    <q-btn v-for="[k, l, flat] in STATS" :key="k" flat dense no-caps stack class="col" style="min-width:0" @click="inspect(p.st[k].key)">
      <div class="text-caption text-grey-6 ellipsis full-width">{{ l || p.attack }}</div>
      <div :class="compact ? 'text-subtitle2' : 'text-subtitle1 text-weight-bold'"><CondNum :row="p.st[k]">{{ flat ? p.st[k].value : fmt(p.st[k].value) }}</CondNum></div>
    </q-btn>
  </div>
  <div v-else class="text-caption text-grey-5 row items-center no-wrap"><q-icon name="extension" color="info" size="18px" class="q-mr-xs" />Outside the content boundary: no numbers. Kept as imported; your answers are stored and exported.</div>
</template>
