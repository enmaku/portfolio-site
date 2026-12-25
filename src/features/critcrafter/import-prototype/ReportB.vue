<script setup>
// PROTOTYPE (#698) take B: no window. The report is a section at the top of the planner, like Needs attention: one line per row, a click
// jumps and flashes, a check ticks it off. It goes away once everything is ticked or fixed, and comes back from Details.
import { ref, watch } from 'vue'
import { imp, items, left, tickable, GROUPS, inGroup, goTo, ok, okAll, usePb, rep } from './imp.js'
const open = ref(true); const all = ref(false)
watch(() => imp.report, (v) => { if (v) { open.value = true; all.value = true; imp.report = false } })
const rows = (k) => inGroup(k).filter((i) => all.value || !i.done)
</script>
<template>
  <q-expansion-item v-if="rep && items.length && (left || all)" v-model="open" dense header-class="text-info" icon="file_download_done" :label="left ? `From the import (${left})` : 'From the import'">
    <div v-if="rep.pets" class="text-caption text-grey-5 q-px-md">Pet choices copied from the viewer: {{ rep.pets.join(', ') }}</div>
    <template v-for="(g, k) in GROUPS" :key="k"><template v-if="rows(k).length">
      <div class="row items-center no-wrap q-px-md q-pt-sm text-caption text-weight-bold"><q-icon :name="g.icon" :color="g.color" size="16px" class="q-mr-xs" />{{ g.label }}<q-tooltip anchor="center right" self="center left" max-width="260px">{{ g.note }}</q-tooltip></div>
      <q-list dense><q-item v-for="i in rows(k)" :key="i.id" clickable @click="goTo(i)">
        <q-item-section><q-item-label lines="1">{{ i.title }}</q-item-label><q-item-label caption lines="1">{{ k === 'differ' ? `${i.cc} here, ${i.pb} in Pathbuilder` : k === 'guess' ? i.cc : i.pb }}</q-item-label></q-item-section>
        <q-item-section side><div class="row no-wrap items-center"><q-btn v-if="k === 'differ' && !i.fixed" flat dense no-caps size="sm" :label="`Use ${i.pb}`" :class="i.wait ? 'im-wait' : ''" @click.stop="i.wait || usePb(i)"><q-tooltip>{{ i.wait ? 'Enter the missing choices first' : 'Adds a custom modifier' }}</q-tooltip></q-btn>
          <q-icon v-if="k === 'enter' && !i.done" name="radio_button_unchecked" color="warning" size="18px" /><q-btn v-else flat round dense size="sm" icon="check" :color="i.done ? 'positive' : 'grey-6'" aria-label="Looks right" @click.stop="ok(i)"><q-tooltip>Looks right</q-tooltip></q-btn></div></q-item-section></q-item></q-list>
    </template></template>
    <div class="row justify-end q-px-sm"><q-btn v-if="tickable" flat dense no-caps size="sm" label="All look right" @click="okAll" /><q-btn v-else-if="!left" flat dense no-caps size="sm" label="Hide" @click="all = false" /></div>
    <q-separator class="q-mt-xs" />
  </q-expansion-item>
</template>
