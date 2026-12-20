<script setup>
// PROTOTYPE (#666). A toy Pets tab so pet conditions can be judged: an animal companion (own HP and conditions) and an
// eidolon (own conditions, HP shared with the character, so its drained changes no HP). Conditions follow the variant.
import { computed } from 'vue'
import { state, engine, fmt, inspect } from '../editor-prototype/store.js'
import { hpOf } from './condActions.js'
import { shown, chipColor } from './condUi.js'
import CondStrip from './CondStrip.vue'
import CondCard from './CondCard.vue'
const pets = computed(() => engine.value.pets)
const cls = (row) => [row.condDelta < 0 ? 'text-red-3' : row.condDelta > 0 ? 'text-green-3' : '', state.condHover && row.condIds.has(state.condHover) ? 'ep-cond-hi' : '']
function openHp(p) { state.hpWho = p.sharedHp ? 'self' : p.id; state.hpDialog = true }
function board(p) { state.boardWho = p.id; state.refTabReq = 'Conditions' }
const STATS = [['ac', 'AC', true], ['fort', 'Fort'], ['ref', 'Ref'], ['will', 'Will'], ['perc', 'Perc'], ['atk', null]]
</script>
<template>
  <div class="column q-gutter-sm">
    <div v-for="p in pets" :key="p.id" class="cc-card">
      <div class="row items-center no-wrap">
        <div class="col"><div class="text-subtitle1 text-weight-bold">{{ p.name }}</div><div class="text-caption text-grey-5">{{ p.kind }} · {{ p.sub }}</div></div>
        <div class="text-right cursor-pointer" @click="openHp(p)">
          <div class="cc-label q-mb-none">{{ p.sharedHp ? 'HP (shared with Ysolde)' : 'HP' }}</div>
          <div class="text-h6"><span :class="{ 'text-red-3': hpOf(p.sharedHp ? 'self' : p.id).cur === 0 }">{{ hpOf(p.sharedHp ? 'self' : p.id).cur }}</span> <span class="text-grey-5">/ <span :class="cls(p.hp)">{{ p.hp.value }}</span></span></div>
        </div>
      </div>
      <div class="row q-gutter-xs q-my-sm">
        <q-btn v-for="[k, l, flat] in STATS" :key="k" flat dense no-caps stack class="col" @click="inspect(p.st[k].key)"><div class="text-caption text-grey-6">{{ l || p.attack }}</div><div class="text-subtitle1 text-weight-bold" :class="cls(p.st[k])">{{ flat ? p.st[k].value : fmt(p.st[k].value) }}</div></q-btn>
      </div>
      <CondStrip v-if="state.condVariant === 'A'" :who="p.id" add empty="No conditions" />
      <CondCard v-else-if="state.condVariant === 'B'" :who="p.id" compact />
      <div v-else class="row items-center q-gutter-xs">
        <q-chip v-for="s in shown(p.id)" :key="s.label" dense :color="chipColor(s)" text-color="white" class="q-ma-none q-mr-xs">{{ s.label }}</q-chip>
        <q-btn flat dense no-caps size="sm" icon="tune" :label="shown(p.id).length ? 'Change' : 'Conditions'" @click="board(p)" />
      </div>
    </div>
  </div>
</template>
