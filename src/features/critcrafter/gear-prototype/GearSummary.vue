<script setup>
// PROTOTYPE (#668). Bulk against the limits, coins (click to edit), invested count, and the automatic bonus progression
// switch. Shared by the three Gear tab takes; `inline` lays it out as one footer row (take C).
import { ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import { bulk, encumbered, overMax, investedCount, INVEST_LIMIT, setCoins, setAbp, coinsCp, money } from './gear.js'
import BulkVal from './BulkVal.vue'
defineProps({ inline: Boolean })
const edit = ref(null)
const openCoins = () => { edit.value = { ...state.money } }
</script>
<template>
  <div :class="inline ? 'row items-center no-wrap q-gutter-md' : 'column q-gutter-sm'">
    <div :class="inline ? 'col' : ''">
      <div class="row items-baseline">
        <span class="cc-label q-mr-sm" style="margin:0">Bulk</span>
        <b class="text-h6" :class="overMax ? 'text-negative' : encumbered ? 'text-warning' : ''"><BulkVal :v="bulk.total" bare /></b>
        <span class="text-grey-5 q-ml-sm">encumbered over {{ bulk.enc }} · max {{ bulk.max }}</span>
        <q-icon name="info" size="16px" class="q-ml-xs text-grey-6"><q-tooltip max-width="320px">Limits are 5 and 10 plus your Strength modifier ({{ bulk.str >= 0 ? '+' : '' }}{{ bulk.str }}). A light item is 0.1 Bulk, and a leftover fraction rounds down against the limits; 1,000 coins make 1 Bulk{{ bulk.coins ? ` (yours: ${bulk.coins})` : '' }}. A worn backpack ignores its first 2 Bulk; an extradimensional container's contents don't count. Items not carried don't count.</q-tooltip></q-icon>
      </div>
      <div class="row no-wrap q-mt-xs" style="height:8px;border-radius:4px;overflow:hidden;background:rgba(255,255,255,.08)">
        <div :style="{ width: Math.min(100, (Math.min(bulk.total, bulk.enc) / bulk.max) * 100) + '%', background: 'var(--q-primary)' }" />
        <div :style="{ width: Math.min(100 - (bulk.enc / bulk.max) * 100, (Math.max(0, Math.min(bulk.total, bulk.max) - bulk.enc) / bulk.max) * 100) + '%', background: '#ffb300' }" />
      </div>
      <div v-if="encumbered" class="text-caption q-mt-xs" :class="overMax ? 'text-negative' : 'text-warning'">{{ overMax ? 'Over your maximum: you can\'t carry this much (warn and allow).' : 'Encumbered: clumsy 1 and −10 ft Speed. It is on your condition strip.' }}</div>
    </div>
    <div class="row items-center q-gutter-xs">
      <q-chip clickable icon="payments" color="grey-9" text-color="white" @click="openCoins">{{ money(coinsCp()) }}<span v-if="state.money.pp" class="q-ml-xs text-caption">({{ state.money.pp }} pp)</span><q-tooltip>Coins: click to edit</q-tooltip></q-chip>
      <q-chip icon="diamond" :color="investedCount() > INVEST_LIMIT ? 'warning' : 'grey-9'" :text-color="investedCount() > INVEST_LIMIT ? 'black' : 'white'">{{ investedCount() }}/{{ INVEST_LIMIT }} invested<q-tooltip>You can invest up to 10 items a day.</q-tooltip></q-chip>
      <q-toggle :model-value="state.abp" dense color="teal" label="Automatic bonus progression" class="q-ml-sm" @update:model-value="setAbp"><q-tooltip max-width="320px">GM Core variant rule: attack, defense, save and perception bonuses come from level, and potency, striking and resilient runes are gone. Property runes stay.</q-tooltip></q-toggle>
    </div>
    <q-dialog :model-value="!!edit" @hide="edit = null">
      <q-card v-if="edit" class="tt-dialog-card" style="width:380px"><q-card-section>
        <div class="cc-label">Coins</div>
        <div class="row q-col-gutter-sm q-mt-xs"><div v-for="k in ['pp', 'gp', 'sp', 'cp']" :key="k" class="col-3"><q-input v-model.number="edit[k]" type="number" dense outlined :label="k" /></div></div>
        <div class="text-caption text-grey-5 q-mt-sm">Buying and selling change these for you; edit them for loot, rewards and payments.</div>
      </q-card-section><q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="edit = null" /><q-btn unelevated no-caps color="primary" label="Save" @click="setCoins(edit); edit = null" /></q-card-actions></q-card>
    </q-dialog>
  </div>
</template>
