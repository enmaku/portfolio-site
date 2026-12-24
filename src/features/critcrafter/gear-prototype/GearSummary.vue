<script setup>
// PROTOTYPE (#668). Bulk against the limits, coins (an input per denomination) and invested count. No automatic bonus progression chip
// here (owner, #673: it forced the Gear tab wider than its column); the switch is in Settings. Shared by the three Gear tab takes; `inline` lays it out as one footer row (take C).
import { state } from '../editor-prototype/store.js'
import { bulk, encumbered, overMax, investedCount, INVEST_LIMIT, setCoins } from './gear.js'
defineProps({ inline: Boolean })
// Coins: one small input per denomination, each after a coin-coloured dot. An edit is one undo step (debounced). Focusing an input
// selects its number, so typing replaces it; the arrow keys still move the caret to add a digit. Enter sets the value at once (no debounce wait) and leaves the box (owner, #673).
const COINS = [
  { k: 'pp', name: 'Platinum pieces', c: 'radial-gradient(circle at 35% 35%, #ffffff, #b9d3e6)' },
  { k: 'gp', name: 'Gold pieces', c: 'radial-gradient(circle at 35% 35%, #ffe680, #c9971c)' },
  { k: 'sp', name: 'Silver pieces', c: 'radial-gradient(circle at 35% 35%, #eceff1, #8e979e)' },
  { k: 'cp', name: 'Copper pieces', c: 'radial-gradient(circle at 35% 35%, #f0a36b, #9a5023)' },
]
const setCoin = (k, v) => { const n = Math.max(0, Math.floor(+v || 0)); if (n !== state.money[k]) setCoins({ ...state.money, [k]: n }) }
</script>
<template>
  <div :class="inline ? 'row items-center no-wrap q-gutter-md' : 'column q-gutter-sm'">
    <div :class="inline ? 'col' : ''">
      <div v-if="state.variants.noBulkLimit" class="row items-center no-wrap cursor-help">
        <span class="cc-label q-mr-sm" style="margin:0">Bulk</span><span>{{ Math.round(bulk.total * 10) / 10 }} carried</span><span class="text-grey-6 q-ml-xs">· no carrying limit</span>
        <q-tooltip max-width="340px">No carrying limit is on in Settings: you're never encumbered and there's no maximum.{{ state.variants.weightlessCoins ? ' Coins count no Bulk.' : '' }}</q-tooltip>
      </div>
      <div v-else class="row items-center no-wrap cursor-help">
        <span class="cc-label q-mr-sm" style="margin:0">Bulk</span>
        <div class="col relative-position" style="height:10px;border-radius:5px;overflow:hidden;background:rgba(255,255,255,.08)">
          <div class="row no-wrap fit">
            <div :style="{ width: Math.min(100, (Math.min(bulk.total, bulk.enc) / bulk.max) * 100) + '%', background: overMax ? 'var(--q-negative)' : 'var(--q-primary)' }" />
            <div :style="{ width: Math.min(100 - (bulk.enc / bulk.max) * 100, (Math.max(0, Math.min(bulk.total, bulk.max) - bulk.enc) / bulk.max) * 100) + '%', background: overMax ? 'var(--q-negative)' : '#ffb300' }" />
          </div>
          <div class="absolute-top" :style="{ left: (bulk.enc / bulk.max) * 100 + '%', width: '2px', height: '100%', background: 'rgba(0,0,0,.55)' }" />
        </div>
        <q-tooltip max-width="340px">
          <div class="text-weight-bold">{{ Math.round(bulk.total * 10) / 10 }} bulk carried</div>
          <div>Encumbered over {{ bulk.enc }} · maximum {{ bulk.max }}</div>
          <div v-if="encumbered" class="q-mt-xs text-weight-bold" :class="overMax ? 'text-red-3' : 'text-amber-3'">{{ overMax ? "Over your maximum: you can't carry this much." : 'Encumbered: clumsy 1 and −10 ft Speed (on your condition strip).' }}</div>
          <div class="q-mt-xs text-grey-4">Limits are 5 and 10 plus your Strength modifier ({{ bulk.str >= 0 ? '+' : '' }}{{ bulk.str }}). A light item is 0.1 Bulk, and a leftover fraction rounds down against the limits; {{ state.variants.weightlessCoins ? 'Coins count no Bulk (Weightless coins, in Settings)' : `1,000 coins make 1 Bulk${bulk.coins ? ` (yours: ${bulk.coins})` : ''}` }}. A worn backpack ignores its first 2 Bulk; an extradimensional container's contents don't count. Items not carried don't count.</div>
        </q-tooltip>
      </div>
    </div>
    <div class="row items-center no-wrap">
      <div class="row items-center no-wrap q-mr-sm ep-coins">
        <label v-for="k in COINS" :key="k.k" class="row items-center no-wrap" style="margin-right: 14px">
          <span class="ep-coin" :style="{ background: k.c }" /><q-input :model-value="state.money[k.k]" type="number" min="0" dense borderless debounce="600" input-class="ep-coin-input" :aria-label="k.name" @focus="(e) => e.target.select()" @keydown.enter.prevent="(e) => { setCoin(k.k, e.target.value); e.target.blur() }" @update:model-value="(v) => setCoin(k.k, v)" />
          <q-tooltip>{{ k.name }}</q-tooltip>
        </label>
      </div>
      <q-space />
      <q-chip icon="diamond" :color="investedCount() > INVEST_LIMIT ? 'warning' : 'grey-9'" :text-color="investedCount() > INVEST_LIMIT ? 'black' : 'white'">{{ investedCount() }}/{{ INVEST_LIMIT }} invested<q-tooltip>You can invest up to 10 items a day.</q-tooltip></q-chip>
    </div>
  </div>
</template>
