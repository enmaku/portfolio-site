<script setup>
// PROTOTYPE (#662): shared caster header: name, tradition, DC / attack (click for Breakdown in the real editor), table-source chip, issue chip.
import { engine, fmt } from './store.js'
import { sp, stats, issuesOf } from './spells.js'
defineProps({ c: { type: Object, required: true }, compact: Boolean })
</script>
<template>
  <div class="row items-center no-wrap q-gutter-x-sm">
    <div class="col"><b>{{ c.name }}</b><span class="text-grey-5"> · {{ c.tradition }} {{ c.type }}</span></div>
    <template v-if="c.type !== 'unsupported'"><q-chip v-if="!compact" dense outline>DC {{ stats(c, engine).dc }}</q-chip><q-chip v-if="!compact" dense outline>{{ fmt(stats(c, engine).atk) }} atk</q-chip></template>
    <q-chip dense :color="c.table.hand ? 'amber-10' : 'grey-8'" text-color="white" :icon="c.table.hand ? 'menu_book' : 'help_outline'" clickable @click.stop="sp.adjust = c.key"><span v-if="!compact">{{ c.table.hand ? 'Table' : 'No table' }}</span><q-tooltip>{{ c.table.label }}. Click for the source and a custom modifier.</q-tooltip></q-chip>
    <q-chip v-if="issuesOf(c).length" dense color="warning" text-color="black" icon="warning">{{ issuesOf(c).length }}<q-tooltip><div v-for="i in issuesOf(c)" :key="i">{{ i }}</div></q-tooltip></q-chip>
  </div>
</template>
