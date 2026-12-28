<script setup>
// The state glyph of an item (held, worn, raised, invested): lit when on. `label` names it with its item for screen readers.
defineProps({ on: Boolean, locked: Boolean, small: Boolean, icon: { type: String, required: true }, size: { type: String, default: '30px' }, color: { type: String, default: undefined }, label: { type: String, required: true }, tip: { type: String, default: '' } })
const emit = defineEmits(['toggle'])
</script>
<template>
  <button type="button" data-play class="cc-equip row items-center justify-center" :style="small ? 'min-width:36px;min-height:36px' : ''" :class="{ 'cc-equip--on': on, 'cc-equip--locked': locked }" :disabled="locked" :aria-pressed="on" :aria-label="label" @click.stop="emit('toggle')" @keyup.stop>
    <q-icon :name="icon" :size="size" :color="color" /><q-tooltip v-if="tip">{{ tip }}</q-tooltip>
  </button>
</template>
