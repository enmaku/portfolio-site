<script setup>
// Variant C, "Timeline": levels are columns, each holding that level's choices as chips. A workbench opens below the chosen chip.
// Undo is a visible history you can click to rewind to. Review (differences, overrides) is a tab beside the sheet.
import { ref } from 'vue'
import { state, slotStatus, slotText, STATUS_TEXT, revertTo } from './store.js'
import StatBlock from './StatBlock.vue'
import SlotEditor from './SlotEditor.vue'
import SyncChip from './SyncChip.vue'
import ReviewPanel from './ReviewPanel.vue'
const open = ref(null); const tab = ref('sheet')
const sel = () => state.slots.find((s) => s.id === open.value)
const levels = () => [...new Set(state.slots.map((s) => s.level))]
const cls = (s) => ({ ok: 'ok', todo: '', unmet: 'warn', unchecked: 'warn', unsupported: 'acc' }[slotStatus(s)])
</script>
<template>
  <div>
    <div class="topbar"><h1 style="margin:0">Ysolde Vane · Human Wizard</h1><span class="grow"></span><SyncChip /></div>
    <div style="display:flex;gap:10px;padding:14px 16px;overflow-x:auto">
      <div v-for="lv in levels()" :key="lv" class="panel" style="min-width:190px">
        <h3>Level {{ lv }}</h3>
        <button v-for="s in state.slots.filter(x => x.level === lv)" :key="s.id" class="opt" :class="[{ sel: open === s.id }]" @click="open = open === s.id ? null : s.id">
          <span class="chip" :class="cls(s)">{{ slotStatus(s) === 'ok' ? '✓' : slotStatus(s) === 'todo' ? '○' : '!' }}</span>
          {{ s.label }}<div class="dim">{{ slotText(s) || 'choose' }}<template v-if="s.imported"> · imported</template></div>
        </button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr 300px;gap:14px;padding:0 16px;align-items:start">
      <div class="panel" style="min-height:160px">
        <template v-if="open && sel()">
          <h2>L{{ sel().level }} · {{ sel().label }} <span v-if="STATUS_TEXT[slotStatus(sel())]" class="chip warn">{{ STATUS_TEXT[slotStatus(sel())] }}</span></h2>
          <SlotEditor :sl="sel()" />
        </template>
        <div v-else class="dim">Pick a chip in the timeline to edit it here.</div>
      </div>
      <div class="panel">
        <div class="row" style="margin-bottom:8px"><button :class="{ on: tab === 'sheet' }" @click="tab = 'sheet'">Sheet</button><button :class="{ on: tab === 'review' }" @click="tab = 'review'">Review</button></div>
        <StatBlock v-if="tab === 'sheet'" /><ReviewPanel v-else />
      </div>
      <div class="panel">
        <h2>History (click to rewind)</h2>
        <div v-if="!state.history.length" class="dim">No changes yet.</div>
        <button v-for="h in [...state.history].map((x, idx) => [x, idx]).reverse()" :key="h[1]" class="opt" @click="revertTo(h[1])">↶ {{ h[0].label }}</button>
      </div>
    </div>
  </div>
</template>
