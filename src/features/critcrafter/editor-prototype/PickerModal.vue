<script setup>
// Ability boosts, skills and languages, as a panel inside the step dialog (#664; feats live in FeatPicker).
import { ref, computed } from 'vue'
import BoostGroups from '../levelup-prototype/BoostGroups.vue'
import SkillList from '../levelup-prototype/SkillList.vue'
import LangPicker from '../levelup-prototype/LangPicker.vue'
import { filled } from '../levelup-prototype/build.js'
import { state, setPick, setBoosts, clearSlot, slotText } from './store.js'
const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['next'])
const sl = computed(() => state.slots.find((s) => s.id === props.id))
const copy = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v)
const staged = ref(copy(sl.value?.value))
const initial = JSON.stringify(staged.value)
function apply() {
  if (!sl.value || JSON.stringify(staged.value) === initial) return
  if (sl.value.kind === 'boost') setBoosts(sl.value, staged.value); else setPick(sl.value, copy(staged.value))
}
defineExpose({ filled: computed(() => !!sl.value && filled(sl.value, staged.value)), apply, clear: () => clearSlot(sl.value), canClear: computed(() => !!sl.value && !!slotText(sl.value)) })
</script>
<template>
  <div v-if="sl" class="column no-wrap" style="height:100%">
    <q-scroll-area v-if="sl.kind === 'boost'" class="col"><div class="q-pa-md q-mx-auto" style="max-width:620px">
      <div class="text-grey-5 q-mb-md">Each source's boosts go to different attributes; boosts from different sources stack. A boost is +2 below 18 and +1 at 18 or higher.</div>
      <BoostGroups v-model="staged" :slot-id="sl.id" />
    </div></q-scroll-area>
    <div v-else class="col" style="width:620px;max-width:100%;margin:0 auto;min-height:0"><LangPicker v-if="sl.kind === 'langs'" v-model="staged" :slot-id="sl.id" /><SkillList v-else v-model="staged" :slot-id="sl.id" @done="emit('next')" /></div>
  </div>
</template>
