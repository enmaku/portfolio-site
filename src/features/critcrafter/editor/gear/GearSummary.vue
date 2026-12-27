<script setup>
// #668: bulk against the limits, coins (an input per denomination) and invested count. No automatic bonus progression chip
// here (owner, #673: it forced the Gear tab wider than its column); the switch is in Settings.
import { state } from '../store/index.js'
import { bulk, encumbered, encumberedNote, overMax, investment, setCoin } from './gear.js'
// #886: the Bulk card writes the carried Bulk and the limits as words, not only on hover, and the bar is a meter that names its value.
import { computed, reactive } from 'vue'
import { bulkWords } from './gearData.js'
const bulkSay = computed(() => bulkWords(bulk.value))
// Coins: one small input per denomination, each after a coin-coloured dot. An edit is one undo step (debounced). Focusing an input
// selects its number, so typing replaces it; the arrow keys still move the caret to add a digit. Enter sets the value at once (no debounce wait) and leaves the box (owner, #673).
const COINS = [
  { k: 'pp', name: 'Platinum pieces', c: 'radial-gradient(circle at 35% 35%, #ffffff, #b9d3e6)' },
  { k: 'gp', name: 'Gold pieces', c: 'radial-gradient(circle at 35% 35%, #ffe680, #c9971c)' },
  { k: 'sp', name: 'Silver pieces', c: 'radial-gradient(circle at 35% 35%, #eceff1, #8e979e)' },
  { k: 'cp', name: 'Copper pieces', c: 'radial-gradient(circle at 35% 35%, #f0a36b, #9a5023)' },
]
// #889: a refused entry (negative or empty) leaves the amount as it was; bumping the key remounts the box with the old number.
const bumps = reactive({ pp: 0, gp: 0, sp: 0, cp: 0 })
const editCoin = (k, v) => { if (!setCoin(k, v)) bumps[k]++ }
import { ro } from '../viewerLink/view.js' // #709
</script>
<template>
  <div class="column q-gutter-sm">
    <!-- #673 (owner): with No bulk tracking on, the Bulk bar and its total go away entirely. -->
    <div v-if="!state.variants.noBulk">
      <div class="row items-center no-wrap cursor-help">
        <span class="cc-label q-mr-sm" style="margin:0">Bulk</span>
        <div class="col relative-position" role="meter" aria-label="Bulk carried" aria-valuemin="0" :aria-valuemax="bulk.max" :aria-valuenow="bulk.total" :aria-valuetext="bulkSay" style="height:10px;border-radius:5px;overflow:hidden;background:rgba(255,255,255,.08)">
          <div class="row no-wrap fit">
            <div :style="{ width: Math.min(100, (Math.min(bulk.total, bulk.enc) / bulk.max) * 100) + '%', background: overMax ? 'var(--q-negative)' : 'var(--q-primary)' }" />
            <div :style="{ width: Math.min(100 - (bulk.enc / bulk.max) * 100, (Math.max(0, Math.min(bulk.total, bulk.max) - bulk.enc) / bulk.max) * 100) + '%', background: overMax ? 'var(--q-negative)' : '#ffb300' }" />
          </div>
          <div class="absolute-top" :style="{ left: (bulk.enc / bulk.max) * 100 + '%', width: '2px', height: '100%', background: 'rgba(0,0,0,.55)' }" />
        </div>
        <q-tooltip max-width="340px">
          <div class="text-weight-bold">{{ Math.round(bulk.total * 10) / 10 }} bulk carried</div>
          <div>Encumbered over {{ bulk.enc }} · maximum {{ bulk.max }}</div>
          <div v-if="encumberedNote" class="q-mt-xs text-weight-bold" :class="overMax ? 'text-red-3' : 'text-amber-3'">{{ encumberedNote }}</div>
          <div class="q-mt-xs text-grey-4">Limits are 5 and 10 plus your Strength modifier ({{ bulk.str >= 0 ? '+' : '' }}{{ bulk.str }}), raised by some feats and items. A light item is 0.1 Bulk, and a leftover fraction rounds down against the limits; {{ state.variants.weightlessCoins ? 'Coins count no Bulk (Weightless coins, in Settings)' : `1,000 coins make 1 Bulk${bulk.coins ? ` (yours: ${bulk.coins})` : ''}` }}. A worn backpack ignores its first 2 Bulk; an extradimensional container's contents don't count. Items not carried don't count.</div>
        </q-tooltip>
      </div>
      <div class="text-caption q-mt-xs" :class="overMax ? 'text-red-3' : encumbered ? 'text-amber-3' : 'text-grey-5'">{{ bulkSay }}</div>
    </div>
    <div class="row items-center no-wrap">
      <div class="row items-center no-wrap q-mr-sm ep-coins">
        <label v-for="k in COINS" :key="k.k" class="row items-center no-wrap" style="margin-right: 14px">
          <span class="ep-coin" :style="{ background: k.c }" /><q-input :key="k.k + ':' + bumps[k.k]" :model-value="state.money[k.k]" type="number" :readonly="ro" min="0" dense borderless debounce="600" input-class="ep-coin-input" :aria-label="k.name" @focus="(e) => e.target.select()" @keydown.enter.prevent="(e) => { editCoin(k.k, e.target.value); e.target.blur() }" @update:model-value="(v) => editCoin(k.k, v)" />
          <q-tooltip>{{ k.name }}</q-tooltip>
        </label>
      </div>
      <q-space />
      <q-chip icon="diamond" :color="investment.count > investment.max ? 'warning' : 'grey-9'" :text-color="investment.count > investment.max ? 'black' : 'white'">{{ investment.count }}/{{ investment.max }} invested<q-tooltip>You can invest up to {{ investment.max }} items a day.</q-tooltip></q-chip>
    </div>
  </div>
</template>
