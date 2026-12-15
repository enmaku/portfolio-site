<script setup>
// Variant B, "One sheet": the character sheet is the editor. Click any choice or empty slot to open an editor drawer.
// A to-do strip lists open choices; problems are marked inline where they occur.
import { ref } from 'vue'
import { state, slotStatus, slotText, STATUS_TEXT, todos, issues, undo, redo } from './store.js'
import StatBlock from './StatBlock.vue'
import SlotEditor from './SlotEditor.vue'
import SyncChip from './SyncChip.vue'
import ReviewPanel from './ReviewPanel.vue'
const open = ref(null)
const groups = [['pick', 'Identity'], ['boost', 'Ability boosts'], ['feat', 'Feats'], ['skill', 'Skill increases']]
const sel = () => state.slots.find((s) => s.id === open.value)
</script>
<template>
  <div>
    <div class="topbar">
      <h1 style="margin:0">Ysolde Vane</h1><span class="dim">Human Wizard · Level {{ state.level }}</span>
      <span class="grow"></span>
      <button :disabled="!state.history.length" @click="undo">Undo “{{ state.history.length ? state.history[state.history.length - 1].label : '' }}”</button>
      <button :disabled="!state.future.length" @click="redo">Redo</button>
    </div>
    <div v-if="todos.length || issues.length" class="panel" style="margin:12px 16px 0;border-color:var(--warn)">
      <span class="warnt">{{ todos.length }} open choices · {{ issues.length }} warnings</span>
      <button v-for="s in [...todos, ...issues]" :key="s.id" style="margin-left:6px" @click="open = s.id">{{ s.label }} L{{ s.level }}</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 340px;gap:14px;padding:14px 16px;align-items:start">
      <div class="panel">
        <div v-for="[kind, title] in groups" :key="kind" style="margin-bottom:12px">
          <h3>{{ title }}</h3>
          <div v-for="s in state.slots.filter(x => x.kind === kind)" :key="s.id" class="stat" @click="open = s.id" :style="open === s.id ? 'background:#1f2b40' : ''">
            <span>L{{ s.level }} {{ s.label }} <span v-if="s.imported" class="chip">imported</span>
              <span v-if="STATUS_TEXT[slotStatus(s)] && slotStatus(s) !== 'todo'" class="chip warn">{{ STATUS_TEXT[slotStatus(s)] }}</span></span>
            <b :class="{ dim: slotStatus(s) === 'todo' }">{{ slotText(s) || '— choose —' }}</b>
          </div>
        </div>
        <h3>Stats</h3><StatBlock />
        <div style="margin-top:12px"><ReviewPanel /></div>
        <div style="margin-top:12px"><SyncChip /></div>
      </div>
      <div class="panel" style="position:sticky;top:10px">
        <template v-if="open && sel()">
          <div class="row"><h2 class="grow">L{{ sel().level }} · {{ sel().label }}</h2><button @click="open = null">Close</button></div>
          <SlotEditor :sl="sel()" />
        </template>
        <div v-else class="dim">Click any row to edit it here. Empty rows show “— choose —”.</div>
      </div>
    </div>
  </div>
</template>
