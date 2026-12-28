<script setup>
// (#662): "Why this many slots?" for hand-authored tables, with the same single custom modifier idea as #659 (per rank here).
import { computed } from 'vue'
import { sp, byKey, slotCount, casterRanks, missingRanks, setAdjust } from './spells.js'
const c = computed(() => byKey(sp.adjust))
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-dialog aria-label="Slots per day" :model-value="!!sp.adjust" @hide="sp.adjust = null">
    <q-card v-if="c" style="width:520px;max-width:94vw" class="tt-dialog-card">
      <q-card-section class="row items-center q-pb-none"><div class="text-h6 col">{{ c.name }}: slots per day</div><q-btn flat round dense icon="close" aria-label="Close" v-close-popup /></q-card-section>
      <q-card-section>
        <div class="text-caption text-grey-5 q-mb-md">Source: {{ c.table.cite }}.</div>
        <div v-for="r in casterRanks(c)" :key="r" class="row items-center no-wrap q-mb-xs">
          <div class="col">Rank {{ r }}<span v-if="!c.custom" class="text-grey-5"> · {{ r in c.slots ? 'table ' + (c.slots[r] - (c.curriculum?.[r] || 0)) : 'not in the table' }}{{ c.curriculum?.[r] ? ` · ${c.font || 'curriculum'} ${c.curriculum[r]}` : '' }}</span><span v-if="c.adj[r]" class="text-amber-5"> · Custom modifier {{ c.adj[r] > 0 ? '+' : '' }}{{ c.adj[r] }}</span></div>
          <q-btn dense flat round icon="remove" :aria-label="`Rank ${r}: one slot fewer`" @click="setAdjust(c, r, (c.adj[r] || 0) - 1)" /><b style="width:2ch;text-align:center" aria-live="polite">{{ slotCount(c, r) }}</b><q-btn dense flat round icon="add" :aria-label="`Rank ${r}: one slot more`" @click="setAdjust(c, r, (c.adj[r] || 0) + 1)" />
        </div>
        <q-btn-dropdown v-if="missingRanks(c).length" flat dense no-caps color="primary" icon="add" label="Add slots at another rank" class="q-mt-sm"><q-list v-roving role="none" dense><q-item v-for="r in missingRanks(c)" :key="r" clickable role="menuitem" v-close-popup @click="setAdjust(c, r, 1)"><q-item-section>Rank {{ r }}</q-item-section></q-item></q-list></q-btn-dropdown>
        <div v-if="!c.custom" class="text-caption text-grey-6 q-mt-md">A modifier replaces any earlier one for that rank; back to the table value removes it. Use it for a house rule or a feature the editor cannot see.</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
