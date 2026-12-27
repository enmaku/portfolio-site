<script setup>
// #673: runes on the Weapons and Defense cards. The item's name already carries its fundamental runes and its
// active property runes ("+1 striking flaming longsword"), so the chips add only what the name can't: a property rune that
// is dormant (no slot) or not counted (a higher copy applies), struck through, and the blessed armament's rune (#925).
// No add buttons on the cards (owner): runes
// are added from the Runes button in the item dialog or the Gear tab's "..." menu. A chip opens the Runes dialog.
import { computed } from 'vue'
import { gs } from '../gear/gear.js'
import { propStatus, armamentProps, statusNote } from './runeRules.js'
const props = defineProps({ it: { type: Object, required: true } })
// A visitor isn't shown dormant picks (#754).
const off = computed(() => propStatus(props.it).filter((x) => x.status !== 'active' && !(ro.value && x.status === 'dormant')))
// #925: the champion's blessed armament gives a rune beside the item's property runes.
const blessed = computed(() => armamentProps(props.it))
import { ro } from '../viewerLink/view.js' // #709
const open = () => { if (ro.value) return; gs.runes = props.it.uid }
import ChipBtn from '../a11y/ChipBtn.vue'
</script>
<template>
  <div v-if="off.length || blessed.length" class="row items-center q-gutter-xs q-mt-xs">
    <ChipBtn v-for="x in blessed" :key="'armament-' + x.name" dense square outline color="deep-purple-3" class="q-ma-none q-mr-xs" :aria-label="`${x.name}: blessed armament rune. Runes`" @click.stop="open"><span :class="{ 'ep-struck': x.status !== 'active' }">{{ x.name }} · blessed armament</span><q-tooltip>{{ x.status === 'active' ? 'Blessed armament rune' : statusNote(x) }}</q-tooltip></ChipBtn>
    <ChipBtn v-for="x in off" :key="x.name + x.i" dense square outline color="grey-6" :icon="x.status === 'dormant' ? 'bedtime' : 'block'" class="q-ma-none q-mr-xs" :aria-label="`${x.name}: ${statusNote(x)}. Runes`" @click.stop="open"><span class="ep-struck">{{ x.name }}</span><q-tooltip>{{ statusNote(x) }}</q-tooltip></ChipBtn>
  </div>
</template>
