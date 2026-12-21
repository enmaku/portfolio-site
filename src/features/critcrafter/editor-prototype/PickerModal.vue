<script setup>
// Ability boosts and skill increases, as a panel inside the step dialog (#664; feats moved to FeatPicker).
import { ref, computed } from 'vue'
import BoostGroups from '../levelup-prototype/BoostGroups.vue'
import { state, SKILLS, setPick, setBoosts, clearSlot, slotText } from './store.js'
const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['next'])
const sl = computed(() => state.slots.find((s) => s.id === props.id))
const q = ref('')
const staged = ref(sl.value?.kind === 'boost' ? { ...sl.value.value } : sl.value?.value || null)
const initial = JSON.stringify(staged.value)
const opts = computed(() => SKILLS.filter((n) => n.toLowerCase().includes((q.value || '').toLowerCase())))
function apply() {
  if (JSON.stringify(staged.value) === initial) return
  if (sl.value.kind === 'boost') setBoosts(sl.value, staged.value); else if (staged.value) setPick(sl.value, staged.value)
}
defineExpose({ apply, clear: () => clearSlot(sl.value), canClear: computed(() => !!sl.value && !!slotText(sl.value)) })
</script>
<template>
  <div v-if="sl" class="column no-wrap" style="height:100%">
    <q-scroll-area v-if="sl.kind === 'boost'" class="col"><div class="q-pa-md q-mx-auto" style="max-width:620px">
      <div class="text-grey-5 q-mb-md">Each source's boosts go to different attributes; boosts from different sources stack. A boost is +2 below 18 and +1 at 18 or higher.</div>
      <BoostGroups v-model="staged" :slot-id="sl.id" />
    </div></q-scroll-area>
    <template v-else>
      <div class="column no-wrap col q-mx-auto full-width" style="max-width:620px">
        <q-input v-model="q" dense outlined clearable placeholder="Search" class="q-pa-md"><template #prepend><q-icon name="search" /></template></q-input>
        <q-scroll-area class="col"><q-list>
          <q-item v-for="o in opts" :key="o" clickable v-ripple :active="staged === o" active-class="bg-primary text-white" @click="staged = o" @dblclick="staged = o; emit('next')"><q-item-section>{{ o }}</q-item-section></q-item>
        </q-list></q-scroll-area>
      </div>
    </template>
  </div>
</template>
