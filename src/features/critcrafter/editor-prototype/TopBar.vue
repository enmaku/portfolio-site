<script setup>
import { state, undo, redo, todos, issues } from './store.js'
import SyncChip from './SyncChip.vue'
defineProps({ planToggle: Boolean })
defineEmits(['plan'])
</script>
<template>
  <div class="topbar">
    <b style="font-size:17px">Menu</b><span class="dim">Ysolde Vane · Wizard {{ state.level }}</span>
    <button v-if="planToggle" @click="$emit('plan')">Plan <span v-if="todos.length + issues.length" class="badge">{{ todos.length + issues.length }}</span></button>
    <span class="grow"></span>
    <button :disabled="!state.history.length" @click="undo">Undo<template v-if="state.history.length"> “{{ state.history[state.history.length - 1].label }}”</template></button>
    <button :disabled="!state.future.length" @click="redo">Redo</button>
    <button>Rest</button><button>Add condition</button>
    <SyncChip />
  </div>
</template>
