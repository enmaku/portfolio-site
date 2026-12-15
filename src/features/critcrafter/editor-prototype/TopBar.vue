<script setup>
import { state, undo, redo, todos, issues } from './store.js'
import SyncChip from './SyncChip.vue'
defineProps({ planToggle: Boolean })
defineEmits(['plan'])
</script>
<template>
  <q-header bordered class="bg-dark text-white">
    <q-toolbar>
      <q-btn v-if="planToggle" flat dense round icon="checklist" aria-label="Plan" @click="$emit('plan')">
        <q-badge v-if="todos.length + issues.length" color="warning" text-color="black" floating>{{ todos.length + issues.length }}</q-badge>
        <q-tooltip>Plan</q-tooltip>
      </q-btn>
      <q-toolbar-title class="text-subtitle1">Ysolde Vane <span class="text-grey-5">· Wizard {{ state.level }}</span></q-toolbar-title>
      <q-btn flat dense round icon="undo" :disable="!state.history.length" @click="undo"><q-tooltip>{{ state.history.length ? `Undo “${state.history[state.history.length - 1].label}”` : 'Nothing to undo' }}</q-tooltip></q-btn>
      <q-btn flat dense round icon="redo" :disable="!state.future.length" @click="redo"><q-tooltip>Redo</q-tooltip></q-btn>
      <q-btn flat dense no-caps label="Rest" /><q-btn flat dense no-caps label="Add condition" class="q-mr-sm" />
      <SyncChip />
    </q-toolbar>
    <slot />
  </q-header>
</template>
