<script setup>
// PROTOTYPE (#673). Runes on the Weapons and Defense cards. The item's name already carries its fundamental runes and its
// active property runes ("+1 striking flaming longsword"), so the chips add only what the name can't: a property rune that
// is dormant (no slot) or not counted (a higher copy applies), struck through. No add buttons on the cards (owner): runes
// are added from the Runes button in the item dialog or the Gear tab's "..." menu. A chip opens the Runes dialog.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { gs } from '../gear-prototype/gear.js'
import { propStatus, slotCount, statusNote } from './runeRules.js'
// #704: in take B a chip opens the checklist in place, in take C the question; otherwise the Runes dialog.
import { dorm, askFor } from '../dormancy-prototype/dorm.js'
import DormList from '../dormancy-prototype/DormList.vue'
const props = defineProps({ it: { type: Object, required: true } })
const off = computed(() => propStatus(props.it, state).filter((x) => x.status !== 'active'))
const canChoose = computed(() => slotCount(props.it, state) > 0 && off.value.some((x) => x.status === 'dormant'))
import { ro } from '../view-prototype/view.js' // #709
const open = () => { if (ro.value) return; if (canChoose.value && dorm.take === 'B') return; if (canChoose.value && dorm.take === 'C') askFor(props.it); else gs.runes = props.it.uid }
</script>
<template>
  <div v-if="off.length" class="row items-center q-gutter-xs q-mt-xs" @click.stop="open">
    <q-chip v-for="x in off" :key="x.name + x.i" dense square clickable outline color="grey-6" :icon="x.status === 'dormant' ? 'bedtime' : 'block'" class="q-ma-none q-mr-xs"><span class="ep-struck">{{ x.name }}</span><q-tooltip>{{ statusNote(x) }}</q-tooltip></q-chip>
    <q-menu v-if="dorm.take === 'B' && canChoose" anchor="bottom left" self="top left"><div class="q-pa-sm" style="width:320px" @click.stop><DormList :it="it" compact /></div></q-menu>
  </div>
</template>
