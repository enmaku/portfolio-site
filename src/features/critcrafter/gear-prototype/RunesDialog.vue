<script setup>
// PROTOTYPE (#668): runes have their own dialog, opened from the item's "..." menu. What is inside is a stand-in (the pills
// from the first gear prototype): the rune system is complex enough to get its own research and prototype ticket.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { gs, fullName } from './gear.js'
import RuneRow from './RuneRow.vue'
const it = computed(() => state.gear.find((g) => g.uid === gs.runes))
</script>
<template>
  <q-dialog :model-value="!!it" @hide="gs.runes = null">
    <q-card v-if="it" class="tt-dialog-card" style="width:520px;max-width:96vw">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <div class="col"><div class="text-h6">Runes</div><div class="text-caption text-grey-5">{{ fullName(it) }}</div></div>
        <q-btn flat round dense icon="close" @click="gs.runes = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pt-none">
        <q-banner dense rounded class="bg-grey-9 text-grey-4 q-mb-md"><template #avatar><span class="ep-rune" aria-hidden="true">ᚱ</span></template>Placeholder. Runes get their own research and prototype step; these pills are a stand-in so the numbers stay live.</q-banner>
        <RuneRow :it="it" />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
