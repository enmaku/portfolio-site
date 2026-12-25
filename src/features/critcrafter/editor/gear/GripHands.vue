<script setup>
// How many hands a weapon takes, as hand glyphs. A versatile one is a button that switches between one and two.
import { computed } from 'vue'
import { toggleGrip } from '../store/index.js'
import { fullName } from './gear.js'
const props = defineProps({ it: { type: Object, required: true } })
const hands = computed(() => `${props.it.grip} hand${props.it.grip > 1 ? 's' : ''}`)
const tip = computed(() => `${props.it.grip}-handed grip: tap to switch to ${props.it.grip === 1 ? 2 : 1} hands`)
</script>
<template>
  <button v-if="it.versatile" type="button" data-play class="ep-plain cc-hands cc-hands--tap row no-wrap items-center" :aria-label="`${fullName(it)}: ${tip.replace('tap to ', '')}`" @click.stop="toggleGrip(it)" @keyup.stop>
    <q-icon name="swap_horiz" size="16px" class="q-mr-xs" /><q-icon v-for="i in it.grip" :key="i" name="pan_tool" size="20px" /><q-tooltip>{{ tip }}</q-tooltip>
  </button>
  <span v-else role="img" :aria-label="hands" class="cc-hands row no-wrap items-center"><q-icon v-for="i in it.grip" :key="i" name="pan_tool" size="20px" /><q-tooltip>{{ hands }}</q-tooltip></span>
</template>
