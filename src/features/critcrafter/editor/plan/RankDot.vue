<script setup>
// #664: A proficiency rank as a letter in a circle: grey U, then a brighter orange for each rank.
// state: held (you have it) | can (this choice would add it) | new (chosen) | off (not reached).
import { RANK_LETTER as LETTER, RANK_NAME as NAME } from './ranks.js'
defineProps({ rank: { type: Number, required: true }, state: { type: String, default: 'held' } })
</script>
<template>
  <span role="img" :aria-label="NAME[rank]" class="ep-dot" :class="['ep-dot--' + rank, 'ep-dot--' + state]" :title="NAME[rank]">{{ LETTER[rank] }}</span>
</template>
