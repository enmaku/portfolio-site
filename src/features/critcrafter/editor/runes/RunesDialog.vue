<script setup>
// #673: the Runes dialog, opened from an item's "..." menu on the Gear tab (decided in #668) or from the rune
// chips on the Weapons and Defense cards.
import { computed } from 'vue'
import { state } from '../store/index.js'
import { money } from '../gear/gearData.js'
import { gs, fullName, coinsCp } from '../gear/gear.js'
import { dorm } from './dorm.js' // #704: opened from the notice, one tab per item it named
import RuneBoard from './RuneBoard.vue'
const it = computed(() => state.gear.find((g) => g.uid === gs.runes))
const queue = computed(() => (dorm.queue.includes(gs.runes) ? state.gear.filter((g) => dorm.queue.includes(g.uid)) : []))
</script>
<template>
  <q-dialog aria-label="Runes" :model-value="!!it" @hide="gs.runes = null; dorm.queue = []">
    <q-card v-if="it" class="tt-dialog-card" style="width:640px;max-width:96vw">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <span class="ep-rune q-mr-sm text-deep-purple-3" aria-hidden="true">ᚱ</span>
        <div class="col"><div class="text-h6">Runes</div><div class="text-caption text-grey-5">{{ fullName(it) }} · coins {{ money(coinsCp()) }}</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="gs.runes = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-tabs v-if="queue.length > 1" v-model="gs.runes" dense no-caps align="left" class="q-px-sm q-mb-sm"><q-tab v-for="g in queue" :key="g.uid" :name="g.uid" :label="g.nick || g.name" /></q-tabs>
      <q-card-section class="q-pt-none" style="max-height:72vh;overflow:auto">
        <RuneBoard :key="it.uid" :it="it" />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
