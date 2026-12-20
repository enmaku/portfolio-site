<script setup>
// PROTOTYPE (#662): "Why this many slots?" for hand-authored tables, with the same single custom modifier idea as #659 (per rank here).
import { computed } from 'vue'
import { sp, byKey, slotCount, casterRanks, setAdjust } from './spells.js'
const c = computed(() => byKey(sp.adjust))
</script>
<template>
  <q-dialog :model-value="!!sp.adjust" @hide="sp.adjust = null">
    <q-card v-if="c" style="width:520px;max-width:94vw" class="tt-dialog-card">
      <q-card-section class="row items-center q-pb-none"><div class="text-h6 col">{{ c.name }}: slots per day</div><q-btn flat round dense icon="close" v-close-popup /></q-card-section>
      <q-card-section>
        <div class="row items-center q-mb-sm"><q-chip dense :color="c.table.hand ? 'amber-9' : 'grey-8'" text-color="white" :icon="c.table.hand ? 'menu_book' : 'help_outline'">{{ c.table.hand ? 'Hand-authored table' : 'No table' }}</q-chip><span class="text-caption text-grey-5">{{ c.table.label }}</span></div>
        <div class="text-caption text-grey-5 q-mb-md">Source: {{ c.table.cite }}. Not machine-readable in Foundry, so the editor's own table carries it, checked against Archives of Nethys in the build's coverage test.</div>
        <div v-for="r in casterRanks(c)" :key="r" class="row items-center no-wrap q-mb-xs">
          <div class="col">Rank {{ r }}<span class="text-grey-5"> · table {{ c.slots[r] }}</span><span v-if="c.adj[r]" class="text-amber-5"> · Custom modifier {{ c.adj[r] > 0 ? '+' : '' }}{{ c.adj[r] }}</span></div>
          <q-btn dense flat round icon="remove" @click="setAdjust(c, r, (c.adj[r] || 0) - 1)" /><b style="width:2ch;text-align:center">{{ slotCount(c, r) }}</b><q-btn dense flat round icon="add" @click="setAdjust(c, r, (c.adj[r] || 0) + 1)" />
        </div>
        <div class="text-caption text-grey-6 q-mt-md">A modifier replaces any earlier one for that rank; back to the table value removes it. Use it for a house rule or a feature the editor cannot see.</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
