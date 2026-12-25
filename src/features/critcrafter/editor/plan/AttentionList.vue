<script setup>
// (#664, compacted in #669) Changes apply at once; anything they break is listed in "Needs attention"
// at the top of the planner, one short line per flagged row. The row itself says why and opens its repairs; a click here
// opens that choice's dialog directly, like the import report's rows (#698; it used to scroll to the row and flash it).
import { computed } from 'vue'
import { state } from '../store/index.js'
import { statusOf, valNow } from './build.js'
const ICON = { unmet: 'warning', unchecked: 'help', shaky: 'link', 'orphan-empty': 'link_off' }
const COLOR = { unmet: 'warning', unchecked: 'warning', shaky: 'amber-3', 'orphan-empty': 'warning' }
const items = computed(() => state.slots.filter((s) => ['unmet', 'unchecked', 'shaky', 'orphan-empty'].includes(statusOf(s))))
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-expansion-item v-if="items.length" default-opened dense header-class="text-warning" :label="'Needs attention (' + items.length + ')'" icon="warning">
    <q-list v-roving role="group" aria-label="Needs attention" dense>
      <q-item v-for="s in items" :key="s.id" dense clickable role="button" @click="state.picking = s.id">
        <q-item-section avatar style="min-width:26px"><q-icon :name="ICON[statusOf(s)]" :color="COLOR[statusOf(s)]" size="16px" /></q-item-section>
        <q-item-section><q-item-label lines="1">{{ valNow(s) || s.label }}</q-item-label></q-item-section>
        <q-item-section side class="text-caption">L{{ s.level }}</q-item-section>
      </q-item>
    </q-list>
  </q-expansion-item>
</template>
