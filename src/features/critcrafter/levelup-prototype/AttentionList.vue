<script setup>
// PROTOTYPE (#664, compacted in #669) variant A: changes apply at once; anything they break is listed in "Needs attention"
// at the top of the planner, one short line per flagged row. The row itself says why and opens its repairs; a click here
// scrolls the planner to that row and highlights it briefly.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { statusOf, valNow } from './build.js'
const ICON = { unmet: 'warning', unchecked: 'help', shaky: 'link', 'orphan-empty': 'link_off' }
const COLOR = { unmet: 'warning', unchecked: 'warning', shaky: 'amber-3', 'orphan-empty': 'warning' }
// The flash takes the same severity colour as the row's icon (an error status would be 'negative', red).
const CSS = { warning: 'var(--q-warning)', negative: 'var(--q-negative)', 'amber-3': '#ffe082' }
const items = computed(() => state.slots.filter((s) => ['unmet', 'unchecked', 'shaky', 'orphan-empty'].includes(statusOf(s))))
function go(s) {
  const el = document.querySelector(`[data-plan-row="${s.id}"]`)
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.style.setProperty('--ep-flash-c', CSS[COLOR[statusOf(s)]] || 'var(--q-warning)')
  el.classList.remove('ep-attn-flash'); void el.offsetWidth; el.classList.add('ep-attn-flash')
  setTimeout(() => el.classList.remove('ep-attn-flash'), 1900)
}
</script>
<template>
  <q-expansion-item v-if="items.length" default-opened dense header-class="text-warning" :label="'Needs attention (' + items.length + ')'" icon="warning">
    <q-list dense>
      <q-item v-for="s in items" :key="s.id" dense clickable @click="go(s)">
        <q-item-section avatar style="min-width:26px"><q-icon :name="ICON[statusOf(s)]" :color="COLOR[statusOf(s)]" size="16px" /></q-item-section>
        <q-item-section><q-item-label lines="1">{{ valNow(s) || s.label }}</q-item-label></q-item-section>
        <q-item-section side class="text-caption">L{{ s.level }}</q-item-section>
      </q-item>
    </q-list>
  </q-expansion-item>
</template>
