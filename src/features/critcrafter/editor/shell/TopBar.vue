<script setup>
// The bar over an open character: plan toggle, name, undo and redo, Add condition, Save (or Save a copy), Settings; the
// character's conditions sit in a second bar while there are any.
import { computed, ref } from 'vue'
import { state, engine, undo, redo, todos, issues } from '../store/index.js'
import { petTodos } from '../pets/pets.js'
import SaveButton from '../library/SaveButton.vue'
import { lib } from '../library/library.js'
import RulesUpdated from '../release/RulesUpdated.vue'
import { charName } from '../plan/details.js'
import SettingsPanel from './SettingsPanel.vue'
import CondStrip from '../conditions/CondStrip.vue'
import { clearConds } from '../conditions/condActions.js'
import { ro } from '../viewerLink/view.js' // #709
import CopyButton from '../viewerLink/CopyButton.vue'
import ChipBtn from '../a11y/ChipBtn.vue'
const open = computed(() => todos.value.length + issues.value.length + petTodos.value.length)
defineEmits(['plan'])
// #975: the explanation is the chip's name, and its tooltip also shows on focus and on a press.
const roText = 'HP, conditions and slots you change here are gone when you close the tab.'
const roTip = ref(null)
const showRo = (e) => { if (e.target.matches(':focus-visible')) roTip.value?.show() }
</script>
<template>
  <q-header elevated>
    <q-toolbar>
      <q-btn flat dense round icon="checklist" :aria-label="!ro && open ? `Plan, ${open} need attention` : 'Plan'" @click="$emit('plan')">
        <q-badge v-if="!ro && open" aria-hidden="true" color="warning" text-color="black" floating>{{ open }}</q-badge>
        <q-tooltip>Plan</q-tooltip>
      </q-btn>
      <q-toolbar-title class="text-subtitle1">{{ charName() }} <span class="text-grey-5">· {{ engine.className || 'Level' }} {{ state.level }}</span><ChipBtn v-if="ro" dense outline icon="visibility" color="grey-5" class="q-ml-sm" :aria-label="`Read-only: ${roText}`" @click="roTip?.show()" @focus="showRo" @blur="roTip?.hide()">Read-only<q-tooltip ref="roTip">{{ roText }}</q-tooltip></ChipBtn></q-toolbar-title>
      <q-btn flat dense round icon="undo" :aria-label="state.history.length ? `Undo ${state.history[state.history.length - 1].label}` : 'Undo'" :disable="!state.history.length" @click="undo"><q-tooltip>{{ state.history.length ? `Undo “${state.history[state.history.length - 1].label}”` : 'Nothing to undo' }}</q-tooltip></q-btn>
      <q-btn flat dense round icon="redo" aria-label="Redo" :disable="!state.future.length" @click="redo"><q-tooltip>Redo</q-tooltip></q-btn>
      <q-btn flat dense no-caps icon="add" label="Add condition" class="q-mr-sm" @click="state.condPicker = { who: 'self' }" />
      <CopyButton v-if="lib.openId === 'shared' && !lib.locks.shared" /><SaveButton v-else-if="!ro" />
      <q-btn flat dense round icon="settings" class="q-ml-sm" aria-label="Settings" @click="state.settingsOpen = true"><q-tooltip>Settings</q-tooltip></q-btn>
      <SettingsPanel />
    </q-toolbar>
    <q-toolbar v-if="state.conds.self.length" class="ep-condbar"><CondStrip who="self" /><q-space />
      <q-btn flat round dense icon="delete" color="negative" aria-label="Remove all conditions" @click="clearConds('self')"><q-tooltip>Remove all conditions</q-tooltip></q-btn>
    </q-toolbar>
    <RulesUpdated />
  </q-header>
</template>
