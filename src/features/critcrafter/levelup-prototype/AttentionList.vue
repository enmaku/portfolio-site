<script setup>
// PROTOTYPE (#664) variant A: changes apply at once; anything they break lands in a "Needs attention" list at the top of
// the planner, each with its reason and one-click repairs. A new character gets a "Start here" line instead of a wizard.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { analysis, statusOf, valNow, ackPick, removeOrphan } from './build.js'
const byId = (id) => state.slots.find((s) => s.id === id)
const items = computed(() => state.slots.filter((s) => ['unmet', 'unchecked', 'shaky', 'orphan-empty'].includes(statusOf(s))).map((s) => ({ s, a: analysis.value[s.id] })))
const firstOpen = computed(() => state.slots.find((s) => s.level <= state.level && statusOf(s) === 'todo'))
const creating = computed(() => !valNow(byId('anc')) || !valNow(byId('cls')))
</script>
<template>
  <div>
    <div v-if="creating && firstOpen" class="cc-card q-ma-sm">
      <div class="text-weight-bold">New character</div>
      <div class="text-caption text-grey-5 q-mb-sm">Pick level 1 top to bottom. The picker's "Accept and next" moves down the list; the sheet fills in as you go.</div>
      <q-btn color="primary" no-caps dense :label="'Start: ' + firstOpen.label" @click="state.picking = firstOpen.id" />
    </div>
    <q-expansion-item v-if="items.length" default-opened dense header-class="text-warning" :label="'Needs attention (' + items.length + ')'" icon="warning">
      <div v-for="{ s, a } in items" :key="s.id" class="q-px-sm q-pb-sm">
        <div class="cc-card" style="padding:8px">
          <div class="text-weight-bold">{{ valNow(s) || s.label }} <span class="text-caption text-grey-5">· {{ s.label }} (L{{ s.level }}{{ s.level > state.level ? ', planned' : '' }})</span></div>
          <template v-if="a.status === 'shaky'"><div class="text-caption text-amber-3">Leans on {{ valNow(byId(a.leansOn)) }} (L{{ byId(a.leansOn).level }}), which is flagged. Fixing that fixes this.</div></template>
          <div v-for="(p, i) in a.problems" :key="i" class="text-caption q-mt-xs"><span class="text-warning">{{ p.text }}</span><span class="text-grey-5">: {{ p.why }}</span>
            <div v-for="f in p.fixes || []" :key="f.label" v-ripple class="ep-fix row no-wrap items-start q-mt-xs relative-position" :class="f.danger ? 'text-negative' : 'text-primary'" @click="f.run()"><q-icon :name="f.danger ? 'delete' : 'build'" size="16px" class="q-mr-xs" style="margin-top:1px" /><span>{{ f.label }}</span></div></div>
          <div class="row q-gutter-xs q-mt-xs">
            <q-btn dense flat no-caps color="primary" :label="a.status === 'orphan-empty' ? 'Choose' : 'Choose another'" @click="state.picking = s.id" />
            <q-btn v-if="['unmet', 'unchecked'].includes(a.status)" dense flat no-caps color="warning" label="Keep it" @click="ackPick(s)" />
            <q-btn v-if="a.status === 'orphan-empty'" dense flat round size="sm" icon="delete" color="negative" @click="removeOrphan(s)"><q-tooltip>Delete</q-tooltip></q-btn>
          </div>
        </div>
      </div>
    </q-expansion-item>
  </div>
</template>
