<script setup>
// Variant A, "Stepper": a guided flow. Left rail lists every choice grouped by level; centre is one choice at a time;
// right is the live sheet. Level-up and creation are the same flow (level-up opens at the first open choice).
import { ref, computed, watch } from 'vue'
import { state, slotStatus, slotText, STATUS_TEXT, todos, undo, redo } from './store.js'
import StatBlock from './StatBlock.vue'
import SlotEditor from './SlotEditor.vue'
import SyncChip from './SyncChip.vue'
import ReviewPanel from './ReviewPanel.vue'
const cur = ref(null)
const review = ref(false)
watch(() => state.preset, () => { review.value = false; cur.value = (todos.value[0] || state.slots[0]).id }, { immediate: true })
const slot = computed(() => state.slots.find((s) => s.id === cur.value))
const levels = computed(() => [...new Set(state.slots.map((s) => s.level))])
function go(d) { const i = state.slots.findIndex((s) => s.id === cur.value); const n = state.slots[i + d]; if (n) cur.value = n.id }
const icon = (s) => ({ ok: '✓', todo: '○', unmet: '⚠', unchecked: '⚠', unsupported: '◇' }[slotStatus(s)])
</script>
<template>
  <div>
    <div class="topbar">
      <h1 style="margin:0">Ysolde Vane · Human Wizard · Level {{ state.level }}</h1>
      <span class="grow"></span>
      <button :disabled="!state.history.length" @click="undo">Undo</button>
      <button :disabled="!state.future.length" @click="redo">Redo</button>
      <SyncChip />
    </div>
    <div style="display:grid;grid-template-columns:260px 1fr 320px;gap:14px;padding:14px;align-items:start">
      <div class="panel">
        <div v-for="lv in levels" :key="lv" style="margin-bottom:8px">
          <h3>Level {{ lv }}</h3>
          <button v-for="s in state.slots.filter(x => x.level === lv)" :key="s.id" class="opt" :class="{ sel: cur === s.id && !review }" @click="cur = s.id; review = false">
            {{ icon(s) }} {{ s.label }} <span class="dim">{{ slotText(s) }}</span>
          </button>
        </div>
        <button class="opt" :class="{ sel: review }" @click="review = true">Review · differences, overrides</button>
      </div>
      <div class="panel">
        <template v-if="!review && slot">
          <h2>Level {{ slot.level }} · {{ slot.label }} <span v-if="STATUS_TEXT[slotStatus(slot)]" class="chip warn">{{ STATUS_TEXT[slotStatus(slot)] }}</span> <span v-if="slot.imported" class="chip">imported</span></h2>
          <SlotEditor :sl="slot" />
          <div class="row" style="margin-top:14px"><button @click="go(-1)">Back</button><span class="grow"></span><span class="dim">{{ todos.length }} choices still open</span><button class="on" @click="go(1)">Next</button></div>
        </template>
        <ReviewPanel v-else />
        <div v-if="state.history.length" class="dim" style="margin-top:10px">Last change: {{ state.history[state.history.length - 1].label }}</div>
      </div>
      <div class="panel"><h2>Sheet (live, click a number)</h2><StatBlock /></div>
    </div>
  </div>
</template>
