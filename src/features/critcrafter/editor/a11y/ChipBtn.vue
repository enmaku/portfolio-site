<script setup>
// #727: a q-chip that is clicked. Quasar gives a clickable chip a Tab stop and Enter, but no role and no Space.
const emit = defineEmits(['click'])
</script>
<template>
  <q-chip clickable role="button" @click="emit('click', $event)" @keyup.enter.stop @keydown.space.prevent @keyup.space.stop="emit('click', $event)"><slot /></q-chip>
</template>
