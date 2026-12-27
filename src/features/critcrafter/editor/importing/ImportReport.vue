<script setup>
// #698: the report is a section at the top of the planner, like Needs attention: one line per row, a click
// opens the choice's or stat's dialog, a check ticks it off. The Finish import button (or the save button) saves once everything is
// settled; then the section goes away, and comes back from Details.
import { ref, watch, computed } from 'vue'
import { imp, items, left, tickable, GROUPS, inGroup, goTo, okAll, rep, must, flags, finishImport } from './imp.js'
import DifferRow from './DifferRow.vue'
import TickBtn from './TickBtn.vue'
import { importing, unfinished } from '../library/library.js'
const open = ref(true); const all = ref(false)
watch(() => imp.report, (v) => { if (v) { open.value = true; all.value = true; imp.report = false } })
const missing = computed(() => inGroup('enter').filter((i) => must(i) && !i.done)) // these lock the numbers that differ
// Accepted rows stay, with a green check, so the user can change their mind. The section goes once the character is saved.
const rows = inGroup
const shown = computed(() => all.value || importing.value)
import HitButton from '../a11y/HitButton.vue'
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-expansion-item v-if="rep && shown && (items.length || importing)" class="im-report" v-model="open" dense header-class="text-info" icon="file_download_done" :label="left ? `From the import (${left})` : 'From the import'">
    <div v-if="rep.pets" class="text-caption text-grey-5 q-px-md">Pet choices copied from the viewer: {{ rep.pets.join(', ') }}</div>
    <template v-for="(g, k) in GROUPS" :key="k"><template v-if="rows(k).length">
      <div class="row items-center no-wrap q-px-md q-pt-sm text-caption text-weight-bold"><q-icon :name="g.icon" :color="rows(k).every((i) => i.done) ? 'positive' : g.color" size="16px" class="q-mr-xs" />{{ g.label }}<q-tooltip anchor="center right" self="center left" max-width="260px">{{ g.note }}</q-tooltip></div>
      <button v-if="k === 'differ' && missing.length && rows(k).some((i) => i.wait)" type="button" class="im-lock row no-wrap items-start" @click="goTo(missing[0])"><q-icon name="lock" color="warning" size="16px" class="q-mr-sm" style="margin-top:2px" /><span class="col">Enter <b>{{ missing.map((i) => i.title).join(', ') }}</b> first. It can change these numbers.</span><q-icon name="chevron_right" size="18px" /></button>
      <q-list v-roving role="group" :aria-label="g.label" dense><template v-for="i in rows(k)" :key="i.id">
        <DifferRow v-if="k === 'differ'" :i="i" />
        <q-item v-else clickable role="group" tabindex="-1" class="ep-hitcard" @click="goTo(i)">
          <q-item-section><q-item-label lines="1"><HitButton :aria-label="i.title + (i.done ? ', done' : '')">{{ i.title }}</HitButton></q-item-label><q-item-label caption :lines="k === 'enter' && i.why ? 2 : 1">{{ k === 'guess' ? i.cc : k === 'choose' && i.done ? `${i.pb}: ${i.cc}` : i.pb }}<template v-if="k === 'enter' && i.why"> · {{ i.why }}</template></q-item-label></q-item-section>
          <q-item-section side><q-icon v-if="must(i) || i.fixed" :name="i.done ? 'check' : 'radio_button_unchecked'" :color="i.done ? 'positive' : 'warning'" size="18px" style="margin-right:3px" /><TickBtn v-else :i="i" /></q-item-section></q-item></template></q-list>
    </template></template>
    <div class="q-px-md q-py-sm column q-gutter-y-sm">
      <q-btn v-if="tickable" outline dense no-caps icon="done_all" label="Accept all" @click="okAll" />
      <div v-if="importing"><q-btn unelevated dense no-caps color="primary" class="full-width" :disable="!!unfinished" :icon="unfinished ? 'lock' : 'save'" :label="unfinished ? `Finish import (${unfinished} left)` : 'Finish import'" @click="finishImport" /><q-tooltip v-if="unfinished">{{ left ? 'Settle everything in this list first' : `Needs attention still has ${flags}` }}</q-tooltip></div>
      <q-btn v-else-if="!left" outline dense no-caps label="Hide" @click="all = false" />
    </div>
    <q-separator class="q-mt-xs" />
  </q-expansion-item>
</template>
<style scoped>
/* Long names are cut off, not let widen the planner: its scroll area is as wide as what is in it. */
.im-report { contain:inline-size }
.im-lock { width:calc(100% - 32px); margin:4px 16px; padding:6px 8px; text-align:left; font:inherit; font-size:12px; line-height:1.4; color:inherit; cursor:pointer; background:rgba(242,192,55,.1); border:1px solid var(--q-warning); border-radius:6px }
</style>
