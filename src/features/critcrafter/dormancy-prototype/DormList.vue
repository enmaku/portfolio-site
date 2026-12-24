<script setup>
// PROTOTYPE (#704) take B: every property rune in one list that never reorders, ticked when active. One slot: radio buttons,
// a click swaps. More: untick one, tick another; the item changes only once every slot is filled again, so it is never short
// and the change is one undo step. Ticks show only when there are more runes than slots. `compact`: the popover on the
// Weapons and Defense cards (no menus, no add row).
import { ref, computed, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { slotCount, propStatus, statusNote } from '../runes-prototype/runeRules.js'
import { rs } from '../runes-prototype/runes.js'
import { setActive } from './dorm.js'
import RuneMenu from './RuneMenu.vue'
const props = defineProps({ it: { type: Object, required: true }, compact: Boolean })
const n = computed(() => slotCount(props.it, state))
const ps = computed(() => propStatus(props.it, state))
const rows = computed(() => [...ps.value].sort((a, b) => a.name.localeCompare(b.name) || a.i - b.i))
const over = computed(() => ps.value.length > n.value)
const choose = computed(() => over.value && n.value > 0)
const ticked = ref([])
const reset = () => { ticked.value = ps.value.slice(0, n.value).map((x) => x.i) }
watch(ps, reset, { immediate: true })
const short = computed(() => (over.value ? n.value - ticked.value.length : 0))
const free = computed(() => Math.max(0, n.value - ps.value.length))
const locked = (x) => n.value > 1 && !short.value && !ticked.value.includes(x.i)
function toggle(x) {
  if (!choose.value || locked(x)) return
  if (n.value === 1) { setActive(props.it, [x.i]); return }
  ticked.value = ticked.value.includes(x.i) ? ticked.value.filter((i) => i !== x.i) : [...ticked.value, x.i]
  if (!short.value) setActive(props.it, ticked.value)
}
const add = () => { rs.pick = { uid: props.it.uid, slot: 'props', idx: null } }
</script>
<template>
  <div>
    <div v-if="over" class="row items-center q-mb-xs text-caption" :class="short ? 'text-amber-4' : 'text-grey-5'" style="min-height:28px">
      <span class="col">{{ !n ? 'No slots: every rune is dormant' : short ? `Choose ${short} more to fill the slot${n > 1 ? 's' : ''}` : n === 1 ? '1 slot: choose the active rune' : `${n} slots, all filled: untick a rune to choose another` }}</span>
      <q-btn v-if="short" flat dense no-caps size="sm" label="Cancel" @click="reset" />
    </div>
    <q-list bordered separator class="rounded-borders">
      <q-item v-for="x in rows" :key="x.name + x.i" :clickable="choose && !locked(x)" :dense="compact" @click="toggle(x)">
        <q-item-section v-if="choose" side class="q-pr-sm">
          <q-icon :name="n === 1 ? (ticked.includes(x.i) ? 'radio_button_checked' : 'radio_button_unchecked') : ticked.includes(x.i) ? 'check_box' : 'check_box_outline_blank'" :color="ticked.includes(x.i) ? 'deep-purple-3' : locked(x) ? 'grey-8' : 'grey-5'" size="22px" />
        </q-item-section>
        <q-item-section>
          <q-item-label><span :class="{ 'ep-struck': over && !ticked.includes(x.i), 'text-grey-6': over && !ticked.includes(x.i) }">{{ x.name }}</span></q-item-label>
          <q-item-label caption lines="1">{{ x.def?.fx }}</q-item-label>
          <q-item-label v-if="x.status === 'outranked'" caption class="text-amber-4">{{ statusNote(x) }}</q-item-label>
        </q-item-section>
        <q-item-section v-if="over && !ticked.includes(x.i)" side class="text-caption text-grey-6">Dormant</q-item-section>
        <q-item-section v-if="!compact" side><RuneMenu :it="it" :x="x" /></q-item-section>
      </q-item>
      <template v-if="!compact"><q-item v-for="i in free" :key="'e' + i" clickable class="text-grey-5" @click="add"><q-item-section>+ Property rune</q-item-section><q-item-section side class="text-caption">Free slot</q-item-section></q-item></template>
    </q-list>
  </div>
</template>
