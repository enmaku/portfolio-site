<script setup>
// #664: one dialog for every plan choice. Back and Forward walk one level's choices in the planner's order
// without the dialog closing; what you pick applies as you leave a step. Accept keeps the current step too; Cancel, X, Escape
// or a click outside drops only what is picked in the current step. Steps already left and repairs stay. One history entry per walk.
import { computed, ref } from 'vue'
import { state, startWalk, petName, statusOf } from '../store/index.js'
import { emptyAcceptMessage } from '../importing/imp.js'
import { choicesFor, petIds, walkRows } from '../pets/pets.js'
import FeatPicker from './FeatPicker.vue'
import PickerModal from './PickerModal.vue'
import PetChoiceDialog from '../pets/PetChoiceDialog.vue'
import ChoicePanel from './ChoicePanel.vue' // #669
import UnsupportedPanel from './UnsupportedPanel.vue' // #797

const walk = startWalk() // one history entry, however many steps

const petRows = () => petIds().flatMap(walkRows)
const keyOf = (x) => (x.pet ? `pet:${x.pet}:${x.key}` : `slot:${x.id}`)
const current = computed(() => (state.petChoice ? { pet: state.petChoice.pet, key: state.petChoice.key } : { id: state.picking }))
// Only the level of the choice being shown.
const level = computed(() => (state.petChoice ? petRows().find((r) => r.pet === state.petChoice.pet && r.key === state.petChoice.key)?.level : state.slots.find((s) => s.id === state.picking)?.level))
const items = computed(() => [...state.slots.filter((s) => s.level === level.value).map((s) => ({ id: s.id })), ...petRows().filter((r) => r.level === level.value).map((r) => ({ pet: r.pet, key: r.key }))])
const index = computed(() => items.value.findIndex((x) => keyOf(x) === keyOf(current.value)))
const slot = computed(() => !state.petChoice && state.slots.find((s) => s.id === state.picking))
const row = computed(() => state.petChoice && choicesFor(state.petChoice.pet).find((r) => r.key === state.petChoice.key))
// An information-only step has nothing to answer or walk: it only closes (#1051).
const info = computed(() => row.value?.kind === 'info')
const panelType = computed(() => (state.petChoice ? PetChoiceDialog : slot.value?.unsupported ? UnsupportedPanel : ['feat', 'pick'].includes(slot.value?.kind) ? FeatPicker : ['spells', 'runes', 'sub', 'details'].includes(slot.value?.kind) ? ChoicePanel : PickerModal))
const title = computed(() => {
  if (row.value) return `${row.value.level > 1 ? 'Level ' + row.value.level + ' · ' : ''}${petName(row.value.pet)} · ${row.value.label}`
  return slot.value ? `Level ${slot.value.level} · ${slot.value.label}` : ''
})
const planned = computed(() => (slot.value?.level || row.value?.level || 0) > state.level)

const panelProps = computed(() => (state.petChoice ? { pet: state.petChoice.pet, choice: state.petChoice.key } : { id: state.picking }))
const panel = ref(null)
const rev = ref(0) // remounts the panel after a change made inside it (repair, clear, acknowledge)
const refused = ref('') // why Accept can't close on a step still empty
function goTo(x) { refused.value = ''; if (x.pet) { state.petChoice = { pet: x.pet, key: x.key }; state.picking = null } else { state.petChoice = null; state.picking = x.id } }
function step(d) {
  panel.value?.apply()
  const to = items.value[index.value + d] // read after applying: a new pick can add or remove granted slots
  if (to) { walk.step(); goTo(to) }
}
function close() { refused.value = ''; state.picking = null; state.petChoice = null }
let done = false
function finish() {
  done = true
  close()
  walk.finish()
}
function accept() {
  // An Enter-again step left empty can't be accepted with nothing chosen: say what was left out and why.
  refused.value = !state.petChoice && slot.value && !panel.value?.filled ? emptyAcceptMessage(slot.value) || '' : ''
  if (refused.value) return
  panel.value?.apply()
  finish()
}
function cancel() {
  if (done) return
  walk.cancel()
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
  walk.step()
  goTo(x)
}
function finishLevel() {
  panel.value?.apply()
  // A pick made on the last step can grant a further slot: go there rather than close.
  const added = items.value.slice(index.value + 1)[0]
  if (added) { walk.step(); goTo(added) } else finish()
}
function clear() {
  refused.value = ''
  const at = index.value
  const list = items.value
  panel.value.clear()
  // Deleting an entry kept beside the plan takes its step with it.
  if (!state.petChoice && !state.slots.some((s) => s.id === state.picking)) {
    const to = [list[at + 1], list[at - 1]].find((x) => x && (x.pet || state.slots.some((s) => s.id === x.id)))
    if (to) goTo(to)
    else finish()
  }
  rev.value++
}
function fix(f) {
  refused.value = ''
  const at = index.value
  const list = items.value
  // A repair that is the user's to make: keep what is staged here and go to that step.
  if (f.open) { panel.value?.apply(); walk.step(); goTo({ id: f.open }); return }
  f.run()
  // A repair can remove the slot being shown (an orphaned granted slot): move to what took its place.
  if (!state.petChoice && !state.slots.some((s) => s.id === state.picking)) goTo(list[at + 1] || list[at - 1])
  rev.value++
}
</script>
<template>
  <q-dialog :aria-label="title" :model-value="true" @hide="cancel">
    <q-card class="column no-wrap" style="width:1100px;max-width:96vw;height:760px;max-height:92vh">
      <q-card-section class="row items-center q-pb-xs no-wrap">
        <div class="col" aria-live="polite"><div class="text-h6">{{ title }}</div>
          <div class="text-caption text-grey-6"><template v-if="index >= 0">{{ index + 1 }} of {{ items.length }} at this level</template><template v-if="planned"><template v-if="index >= 0"> · </template>planned</template></div></div>
        <q-btn v-if="panel?.canClear" flat round dense icon="delete" color="negative" aria-label="Clear this choice" class="q-mr-sm" @click="clear"><q-tooltip>Clear this choice</q-tooltip></q-btn>
        <q-btn flat round dense icon="close" aria-label="Close" @click="cancel" />
      </q-card-section>
      <div class="col" style="min-height:0">
        <component :is="panelType" v-bind="panelProps" :key="keyOf(current) + ':' + rev + (slot?.unsupported ? ':unsupported' : '')" ref="panel" @accept="accept" @next="step(1)" @fix="fix" @changed="rev++" />
      </div>
      <q-banner v-if="refused" dense rounded class="bg-warning text-black q-mx-md q-mb-sm" role="alert"><template #avatar><q-icon name="warning" /></template>{{ refused }}</q-banner>
      <q-separator v-if="!info" />
      <q-card-actions v-if="!info" class="row no-wrap items-center">
        <div class="col"><q-btn flat no-caps icon="arrow_back" label="Back" :disable="index <= 0" @click="step(-1)" /></div>
        <div class="row no-wrap q-gutter-sm"><q-btn color="primary" no-caps label="Accept" style="min-width:110px" @click="accept" /><q-btn flat no-caps label="Cancel" style="min-width:110px" @click="cancel" /></div>
        <div class="col text-right"><q-btn v-if="last && elsewhere" flat no-caps color="warning" icon-right="warning" :label="unfinished.length === 1 ? `${nameOf(unfinished[0])} unfinished` : `${unfinished.length} choices unfinished`" @click="toFirstUnfinished"><q-tooltip v-if="unfinished.length > 1">{{ unfinished.map(nameOf).join(', ') }}</q-tooltip></q-btn>
          <q-btn v-else-if="last && !unfinished.length" flat no-caps color="positive" icon-right="checklist" label="Finish level" @click="finishLevel" />
          <q-btn v-else-if="!last" flat no-caps icon-right="arrow_forward" label="Forward" :disable="index < 0" @click="step(1)" /></div>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
