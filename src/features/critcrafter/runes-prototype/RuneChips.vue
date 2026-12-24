<script setup>
// PROTOTYPE (#673). Runes on the Weapons and Defense cards. The item's name already carries its fundamental runes and its
// active property runes ("+1 striking flaming longsword"), so the chips add what the name can't: a property rune that is
// dormant (no slot) or not counted (a higher copy applies), struck through, and free slots; a runeless item gets an
// "Add runes" chip. Any chip opens the Runes dialog.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { gs } from '../gear-prototype/gear.js'
import { kindOf, slotCount, propStatus, statusNote, isSpecific, takesRunes } from './runeRules.js'
const props = defineProps({ it: { type: Object, required: true } })
const ps = computed(() => propStatus(props.it, state))
const off = computed(() => ps.value.filter((x) => x.status !== 'active'))
const free = computed(() => (kindOf(props.it) === 'shield' || isSpecific(props.it) ? 0 : Math.max(0, slotCount(props.it, state) - ps.value.filter((x) => x.status !== 'dormant').length)))
const bare = computed(() => takesRunes(props.it) && !props.it.runes?.pot && !props.it.runes?.str && !props.it.runes?.reinf && !(props.it.runes?.props || []).length)
const open = () => { gs.runes = props.it.uid }
</script>
<template>
  <div v-if="bare" class="row items-center q-mt-xs" @click.stop="open"><q-chip dense square clickable outline color="deep-purple-3" class="q-ma-none"><span class="ep-rune q-mr-xs" aria-hidden="true" style="width:16px;height:16px;font-size:15px">ᚱ</span>Add runes</q-chip></div>
  <div v-else-if="off.length || free" class="row items-center q-gutter-xs q-mt-xs" @click.stop="open">
    <q-chip v-for="x in off" :key="x.name + x.i" dense square clickable outline color="grey-6" :icon="x.status === 'dormant' ? 'bedtime' : 'block'" class="q-ma-none q-mr-xs"><span class="ep-struck">{{ x.name }}</span><q-tooltip>{{ statusNote(x) }}</q-tooltip></q-chip>
    <q-chip v-if="free" dense square clickable outline color="deep-purple-3" icon="add" class="q-ma-none">{{ free }} free rune slot{{ free === 1 ? '' : 's' }}<q-tooltip>Open Runes to add a property rune</q-tooltip></q-chip>
  </div>
</template>
