<script setup>
// #669: the step dialog's panel for the "Spellbook", "<feat>: <choice>" and "Name and details" steps.
// Same contract as the other panels: apply() as the step is left, filled, clear, canClear.
import { computed, ref } from 'vue'
import { state, slotById, setPick, clearSlot, setDetails } from '../store/index.js'
import { learnedAt, setLearned, spellsWanted } from '../store/toy/learned.js'
import SpellLearn from './SpellLearn.vue'
import SubChoice from './SubChoice.vue'
import DetailsForm from './DetailsForm.vue'
const props = defineProps({ id: { type: String, required: true } })
defineEmits(['next', 'accept', 'fix', 'changed'])
const sl = computed(() => state.slots.find((s) => s.id === props.id))
const by = computed(() => slotById(sl.value?.grantedBy))
const kind = computed(() => sl.value?.kind)
const initial = kind.value === 'sub' ? sl.value.value : kind.value === 'details' ? { ...state.ch.details } : [...learnedAt(sl.value.level)]
const staged = ref(kind.value === 'details' ? { ...initial } : Array.isArray(initial) ? [...initial] : initial)
const changed = () => JSON.stringify(staged.value) !== JSON.stringify(initial)
function apply() {
  if (!changed()) return
  if (kind.value === 'sub') setPick(sl.value, staged.value)
  else if (kind.value === 'details') setDetails(staged.value)
  else setLearned(sl.value.level, staged.value)
}
const filled = computed(() => {
  if (kind.value === 'sub') return !!staged.value
  if (kind.value === 'details') return !!staged.value.name?.trim()
  const w = spellsWanted(sl.value.level); if (!w) return true
  return staged.value.length >= w.cantrips + w.spells
})
function clear() { if (kind.value === 'sub') clearSlot(sl.value); else if (kind.value === 'details') setDetails({}); else setLearned(sl.value.level, []) }
const canClear = computed(() => (kind.value === 'sub' ? !!sl.value.value : kind.value === 'details' ? Object.values(state.ch.details).some(Boolean) : learnedAt(sl.value.level).length > 0))
defineExpose({ apply, filled, clear, canClear })
</script>
<template>
  <div v-if="sl" class="column no-wrap" style="height:100%">
    <template v-if="kind === 'sub'">
      <div class="q-pa-md q-mx-auto" style="max-width:720px;width:100%">
        <div class="text-subtitle1 q-mb-xs">{{ sl.from }} <span v-if="by" class="text-grey-6 text-caption">· {{ by.label }} (L{{ by.level }})</span></div>
        <SubChoice v-model="staged" :slot-id="sl.id" />
      </div>
    </template>
    <q-scroll-area v-else-if="kind === 'details'" class="col"><div class="q-pa-md q-mx-auto" style="max-width:720px">
      <div class="text-grey-5 q-mb-md">Only the name is needed; everything else is optional and can be changed here at any time. The Details tab shows it.</div>
      <DetailsForm v-model="staged" />
    </div></q-scroll-area>
    <template v-else>
      <div class="col" style="min-height:0;width:720px;max-width:100%;margin:0 auto"><SpellLearn v-model="staged" :level="sl.level" /></div>
    </template>
  </div>
</template>
