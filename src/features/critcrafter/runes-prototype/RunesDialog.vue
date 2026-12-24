<script setup>
// PROTOTYPE (#673). The Runes dialog, opened from an item's "..." menu on the Gear tab (decided in #668) or from the rune
// chips on the Weapons and Defense cards. ?runes=A|B|C picks the take: A slot board, B workbench, C work order.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { money } from '../gear-prototype/gearData.js'
import { gs, fullName, coinsCp } from '../gear-prototype/gear.js'
import { rs } from './runes.js'
import { dorm } from '../dormancy-prototype/dorm.js' // #704: opened from the notice, one tab per item it named
import RunesA from './RunesA.vue'
import RunesB from './RunesB.vue'
import RunesC from './RunesC.vue'
const it = computed(() => state.gear.find((g) => g.uid === gs.runes))
const queue = computed(() => (dorm.queue.includes(gs.runes) ? state.gear.filter((g) => dorm.queue.includes(g.uid)) : []))
const width = computed(() => ({ A: 640, B: 960, C: 860 })[rs.variant])
</script>
<template>
  <q-dialog :model-value="!!it" @hide="gs.runes = null; dorm.queue = []">
    <q-card v-if="it" class="tt-dialog-card" :style="`width:${width}px;max-width:96vw`">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <span class="ep-rune q-mr-sm text-deep-purple-3" aria-hidden="true">ᚱ</span>
        <div class="col"><div class="text-h6">Runes</div><div class="text-caption text-grey-5">{{ fullName(it) }} · coins {{ money(coinsCp()) }}</div></div>
        <q-btn flat round dense icon="close" @click="gs.runes = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-tabs v-if="queue.length > 1" v-model="gs.runes" dense no-caps align="left" class="q-px-sm q-mb-sm"><q-tab v-for="g in queue" :key="g.uid" :name="g.uid" :label="g.nick || g.name" /></q-tabs>
      <q-card-section class="q-pt-none" style="max-height:72vh;overflow:auto">
        <RunesB v-if="rs.variant === 'B'" :key="'B' + it.uid" :it="it" />
        <RunesC v-else-if="rs.variant === 'C'" :key="'C' + it.uid" :it="it" />
        <RunesA v-else :key="'A' + it.uid" :it="it" />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
