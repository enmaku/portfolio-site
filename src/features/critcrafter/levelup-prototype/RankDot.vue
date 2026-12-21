<script setup>
// PROTOTYPE (#664). A proficiency rank as a letter in a circle: grey U, then a brighter orange for each rank.
// state: held (you have it) | can (this choice would add it) | new (chosen) | off (not reached).
defineProps({ rank: { type: Number, required: true }, state: { type: String, default: 'held' } })
const LETTER = { 0: 'U', 2: 'T', 4: 'E', 6: 'M', 8: 'L' }
const NAME = { 0: 'Untrained', 2: 'Trained', 4: 'Expert', 6: 'Master', 8: 'Legendary' }
</script>
<template>
  <span class="ep-dot" :class="['ep-dot--' + rank, 'ep-dot--' + state]" :title="NAME[rank]">{{ LETTER[rank] }}</span>
</template>
