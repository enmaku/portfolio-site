<script setup>
// PROTOTYPE (#669) take C: at the top of the Spells tab, the wizard's spellbook by the level each spell was learned at.
// A level still owed spells says so and opens the picker; the plan only points here.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { cx, learnStatus, learnedAt } from './choices.js'
const levels = computed(() => Array.from({ length: Math.min(20, state.level + 1) }, (_, i) => i + 1).filter((L) => learnStatus(L)))
</script>
<template>
  <div v-if="levels.length" class="cc-card q-mb-sm" :class="{ 'ep-flash': cx.flash === 'spells' }">
    <div class="cc-label">Spellbook · learned by level</div>
    <q-list dense separator>
      <q-item v-for="L in levels" :key="L" dense clickable :class="{ 'ep-unreached': L > state.level }" @click="cx.learnFor = L">
        <q-item-section side style="min-width:48px">L{{ L }}</q-item-section>
        <q-item-section><q-item-label :class="learnedAt(L).length ? '' : 'text-grey-6'">{{ learnStatus(L).text || 'Nothing learned yet' }}</q-item-label>
          <q-item-label v-if="!learnStatus(L).done" caption :class="L > state.level ? 'text-grey-6' : 'text-warning'">{{ L > state.level ? 'Planned' : 'To learn' }}: {{ learnStatus(L).cantrips - learnStatus(L).c > 0 ? (learnStatus(L).cantrips - learnStatus(L).c) + ' cantrips, ' : '' }}{{ learnStatus(L).spells - learnStatus(L).s }} spells, rank {{ learnStatus(L).cap }} or lower</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="learnStatus(L).done ? 'check' : 'add_circle'" :color="learnStatus(L).done ? 'positive' : 'primary'" size="18px" /></q-item-section>
      </q-item>
      <q-item v-if="state.ch.extraBook.length" dense><q-item-section side style="min-width:48px" class="text-grey-6">—</q-item-section><q-item-section><q-item-label>{{ state.ch.extraBook.join(', ') }}</q-item-label><q-item-label caption>Copied from scrolls (Learn a Spell), not from level-up</q-item-label></q-item-section></q-item>
    </q-list>
  </div>
</template>
