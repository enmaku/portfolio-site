<script setup>
import { state, undo, redo, todos, issues } from './store.js'
import { petTodos } from '../pets-prototype/pets.js'
// #695 character library: SaveButton (save split button, far right) replaces SyncChip; B keeps a hamburger menu.
import SaveButton from '../library-prototype/SaveButton.vue'
import FileMenu from '../library-prototype/FileMenu.vue'
import { lib, closeChar, goHome } from '../library-prototype/library.js'
import { charName, elsewhereTodos } from '../choices-prototype/choices.js' // #669
import SettingsPanel from './SettingsPanel.vue'
import { lv, startGuide } from '../levelup-prototype/build.js'
import CondStrip from '../conditions-prototype/CondStrip.vue'
import { clearConds } from '../conditions-prototype/condActions.js'
import { shown, condBg, condFg } from '../conditions-prototype/condUi.js'
// #666: what "Add condition" does depends on the conditions variant (A picker dialog, B the sheet card's box, C the board tab).
function addCondition() {
  if (state.condVariant === 'A') state.condPicker = { who: 'self' }
  else if (state.condVariant === 'B') state.condFocus++
  else { state.boardWho = 'self'; state.refTabReq = 'Conditions' }
}
import { imp, rep, left } from '../import-prototype/imp.js' // #698
import { ro, alone, gone, isOwn, view } from '../view-prototype/view.js' // #709
import CopyButton from '../view-prototype/CopyButton.vue'
const openLibrary = () => goHome()
defineProps({ planToggle: Boolean })
defineEmits(['plan'])
</script>
<template>
  <q-header elevated>
    <!-- #709 take B: a shared character's own page has its own bar. -->
    <q-toolbar v-if="alone">
      <q-toolbar-title class="text-subtitle1">{{ charName() }} <span class="text-grey-5">· Wizard {{ state.level }}</span></q-toolbar-title>
      <q-btn flat dense no-caps no-wrap icon="local_library" label="My Library" class="q-px-sm" @click="openLibrary" /><CopyButton />
    </q-toolbar>
    <q-banner v-if="ro && view.take === 'C'" dense class="bg-blue-grey-9"><template #avatar><q-icon name="lock" size="20px" /></template>{{ isOwn ? 'This is your character as others see it.' : 'Someone shared this character with you. It\'s read-only. HP, conditions and slots you change are kept in this browser, for you only.' }}</q-banner>
    <q-toolbar v-if="!alone">
      <q-btn v-if="lib.variant === 'A'" flat dense no-caps icon="arrow_back" label="Characters" class="q-mr-sm" @click="closeChar()"><q-tooltip>Close this character and go back to the list</q-tooltip></q-btn>
      <FileMenu v-if="lib.variant === 'B'" hamburger />
      <q-btn v-if="planToggle" flat dense round icon="checklist" aria-label="Plan" @click="$emit('plan')">
        <q-badge v-if="!gone && (todos.length + issues.length + petTodos.length + elsewhereTodos.length)" color="warning" text-color="black" floating>{{ todos.length + issues.length + petTodos.length + elsewhereTodos.length }}</q-badge>
        <q-tooltip>Plan</q-tooltip>
      </q-btn>
      <q-toolbar-title class="text-subtitle1">{{ charName() }} <span class="text-grey-5">· Wizard {{ state.level }}</span><q-chip v-if="ro && view.take === 'A'" dense outline icon="visibility" color="grey-5" class="q-ml-sm">Read-only<q-tooltip>HP, conditions and slots you change here are gone when you close the tab.</q-tooltip></q-chip></q-toolbar-title>
      <q-btn v-if="lv.variant === 'B' && !lv.guide && state.level < 20" unelevated dense no-caps color="primary" icon="arrow_upward" :label="'Level up to ' + (state.level + 1)" class="q-mr-sm q-px-sm" @click="startGuide(state.level + 1)" />
      <q-btn flat dense round icon="undo" :disable="!state.history.length" @click="undo"><q-tooltip>{{ state.history.length ? `Undo “${state.history[state.history.length - 1].label}”` : 'Nothing to undo' }}</q-tooltip></q-btn>
      <q-btn flat dense round icon="redo" :disable="!state.future.length" @click="redo"><q-tooltip>Redo</q-tooltip></q-btn>
      <q-btn flat dense no-caps icon="add" label="Add condition" class="q-mr-sm" @click="addCondition" />
      <q-chip v-if="imp.take === 'C' && rep && left" clickable dense outline color="info" icon="compare" :label="`Import (${left})`" @click="imp.report = true" />
      <CopyButton v-if="ro" /><SaveButton v-else />
      <q-btn flat dense round icon="settings" class="q-ml-sm" aria-label="Settings" @click="state.settingsOpen = true"><q-tooltip>Settings</q-tooltip></q-btn>
      <SettingsPanel />
    </q-toolbar>
    <q-toolbar v-if="state.condVariant === 'A' && state.conds.self.length" class="ep-condbar"><CondStrip who="self" /><q-space />
      <q-btn flat round dense icon="delete" color="negative" aria-label="Remove all conditions" @click="clearConds('self')"><q-tooltip>Remove all conditions</q-tooltip></q-btn>
    </q-toolbar>
    <q-toolbar v-if="state.condVariant === 'C' && state.conds.self.length" class="ep-condbar cursor-pointer" @click="state.boardWho = 'self'; state.refTabReq = 'Conditions'">
      <q-chip v-for="s in shown('self')" :key="s.label" dense :style="{ background: condBg(s), color: condFg(s) }" class="q-ma-none q-mr-xs">{{ s.label }}</q-chip>
    </q-toolbar>
    <slot />
  </q-header>
</template>
