<script setup>
// PROTOTYPE (#664). One dialog for every plan choice. Back and Forward walk one level's choices in the planner's order
// without the dialog closing; what you pick applies as you leave a step. Accept keeps the current step too; Cancel, X, Escape
// or a click outside drops only the current step. Steps already left stay. One history entry per walk.
import { computed, ref } from 'vue'
import { state, snapshot, restore, petName } from '../editor-prototype/store.js'
import { statusOf } from './build.js'
import { choicesFor, petIds } from '../pets-prototype/pets.js'
import FeatPicker from './FeatPicker.vue'
import PickerModal from '../editor-prototype/PickerModal.vue'
import PetChoiceDialog from '../pets-prototype/PetChoiceDialog.vue'
import ChoicePanel from '../choices-prototype/ChoicePanel.vue' // #669

const before = snapshot()
const outer = state.batching // a guided level-up (take B) keeps its own single history entry
state.batching = true
if (!outer) state.batchLabels = []
let entered = { snap: before, labels: state.batchLabels.length } // where the current step started

const petRows = () => (state.petVariant === 'B' ? [] : petIds().flatMap((id) => choicesFor(id).filter((r) => r.kind !== 'name' && !r.sub)))
const keyOf = (x) => (x.pet ? `pet:${x.pet}:${x.key}` : `slot:${x.id}`)
const current = computed(() => (state.petChoice ? { pet: state.petChoice.pet, key: state.petChoice.key } : { id: state.picking }))
// Only the level of the choice being shown.
const level = computed(() => (state.petChoice ? petRows().find((r) => r.pet === state.petChoice.pet && r.key === state.petChoice.key)?.level : state.slots.find((s) => s.id === state.picking)?.level))
const items = computed(() => [...state.slots.filter((s) => s.level === level.value).map((s) => ({ id: s.id })), ...petRows().filter((r) => r.level === level.value).map((r) => ({ pet: r.pet, key: r.key }))])
const index = computed(() => items.value.findIndex((x) => keyOf(x) === keyOf(current.value)))
const slot = computed(() => !state.petChoice && state.slots.find((s) => s.id === state.picking))
const row = computed(() => state.petChoice && choicesFor(state.petChoice.pet).find((r) => r.key === state.petChoice.key))
const panelType = computed(() => (state.petChoice ? PetChoiceDialog : ['feat', 'pick'].includes(slot.value?.kind) ? FeatPicker : ['spells', 'feature', 'sub', 'details'].includes(slot.value?.kind) ? ChoicePanel : PickerModal))
const title = computed(() => {
  if (row.value) return `${row.value.level > 1 ? 'Level ' + row.value.level + ' · ' : ''}${petName(row.value.pet)} · ${row.value.label}`
  return slot.value ? `Level ${slot.value.level} · ${slot.value.label}` : ''
})
const planned = computed(() => (slot.value?.level || row.value?.level || 0) > state.level)

const panelProps = computed(() => (state.petChoice ? { pet: state.petChoice.pet, choice: state.petChoice.key } : { id: state.picking }))
const panel = ref(null)
const rev = ref(0) // remounts the panel after a change made inside it (repair, clear, acknowledge)
function goTo(x) {
  if (x.pet) { state.petChoice = { pet: x.pet, key: x.key }; state.picking = null } else { state.petChoice = null; state.picking = x.id }
}
function step(d) {
  panel.value?.apply()
  const to = items.value[index.value + d] // read after applying: a new pick can add or remove granted slots
  if (to) { entered = { snap: snapshot(), labels: state.batchLabels.length }; goTo(to) }
}
function close() { state.batching = outer; state.picking = null; state.petChoice = null }
let done = false
function finish() {
  done = true
  close()
  const n = state.batchLabels.length
  if (!outer && n) { state.history.push({ label: n === 1 ? state.batchLabels[0] : `${n} choices`, before }); state.future = [] }
}
function accept() {
  panel.value?.apply()
  finish()
}
function cancel() {
  if (done) return
  restore(entered.snap)
  state.batchLabels.length = entered.labels
  finish()
}
// The last step only offers "Finish level" once every choice on the level is made, counting the one still on screen.
const unfinished = computed(() => items.value.filter((x) => {
  if (keyOf(x) === keyOf(current.value)) return panel.value ? !panel.value.filled : false
  return x.pet ? petRows().find((r) => r.pet === x.pet && r.key === x.key)?.status === 'todo' : statusOf(state.slots.find((s) => s.id === x.id)) === 'todo'
}))
const nameOf = (x) => (x.pet ? petRows().find((r) => r.pet === x.pet && r.key === x.key)?.label : state.slots.find((s) => s.id === x.id)?.label)
const elsewhere = computed(() => unfinished.value.some((x) => keyOf(x) !== keyOf(current.value))) // not just the step on screen
const last = computed(() => index.value >= 0 && index.value === items.value.length - 1)
function toFirstUnfinished() {
  panel.value?.apply()
  const x = unfinished.value[0]
  if (!x || keyOf(x) === keyOf(current.value)) return
  entered = { snap: snapshot(), labels: state.batchLabels.length }
  goTo(x)
}
function finishLevel() {
  panel.value?.apply()
  // A pick made on the last step can grant a further slot: go there rather than close.
  const added = items.value.slice(index.value + 1)[0]
  if (added) { entered = { snap: snapshot(), labels: state.batchLabels.length }; goTo(added) } else finish()
}
function clear() { panel.value.clear(); rev.value++ }
function fix(f) {
  const at = index.value
  const list = items.value
  f.run()
  // A repair can remove the slot being shown (an orphaned granted slot): move to what took its place.
  if (!state.petChoice && !state.slots.some((s) => s.id === state.picking)) goTo(list[at + 1] || list[at - 1])
  rev.value++
}
</script>
<template>
  <q-dialog :model-value="true" @hide="cancel">
    <q-card class="column no-wrap" style="width:1100px;max-width:96vw;height:760px;max-height:92vh">
      <q-card-section class="row items-center q-pb-xs no-wrap">
        <div class="col"><div class="text-h6">{{ title }}</div>
          <div class="text-caption text-grey-6"><template v-if="index >= 0">{{ index + 1 }} of {{ items.length }} at this level</template><template v-if="planned"> · planned</template></div></div>
        <q-btn v-if="panel?.canClear" flat round dense icon="delete" color="negative" aria-label="Clear this choice" class="q-mr-sm" @click="clear"><q-tooltip>Clear this choice</q-tooltip></q-btn>
        <q-btn flat round dense icon="close" @click="cancel" />
      </q-card-section>
      <div class="col" style="min-height:0">
        <component :is="panelType" v-bind="panelProps" :key="keyOf(current) + ':' + rev" ref="panel" @accept="accept" @next="step(1)" @fix="fix" @changed="rev++" />
      </div>
      <q-separator />
      <q-card-actions class="row no-wrap items-center">
        <div class="col"><q-btn flat no-caps icon="arrow_back" label="Back" :disable="index <= 0" @click="step(-1)" /></div>
        <div class="row no-wrap q-gutter-sm"><q-btn color="primary" no-caps label="Accept" style="min-width:110px" @click="accept" /><q-btn flat no-caps label="Cancel" style="min-width:110px" @click="cancel" /></div>
        <div class="col text-right"><q-btn v-if="last && elsewhere" flat no-caps color="warning" icon-right="warning" :label="unfinished.length === 1 ? `${nameOf(unfinished[0])} unfinished` : `${unfinished.length} choices unfinished`" @click="toFirstUnfinished"><q-tooltip v-if="unfinished.length > 1">{{ unfinished.map(nameOf).join(', ') }}</q-tooltip></q-btn>
          <q-btn v-else-if="last && !unfinished.length" flat no-caps color="positive" icon-right="checklist" label="Finish level" @click="finishLevel" />
          <q-btn v-else-if="!last" flat no-caps icon-right="arrow_forward" label="Forward" :disable="index < 0" @click="step(1)" /></div>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
