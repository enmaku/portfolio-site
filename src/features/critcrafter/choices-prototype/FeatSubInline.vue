<script setup>
// PROTOTYPE (#669) take C: a feat's inner choice on the Feats tab row itself, as a small dropdown.
import { computed } from 'vue'
import { subDef, subVal, setSub, subOptions } from './choices.js'
import { skillsAt } from '../levelup-prototype/build.js'
const props = defineProps({ featSlot: { type: Object, required: true } })
const d = computed(() => subDef(props.featSlot))
const opts = computed(() => subOptions(props.featSlot, skillsAt).filter((o) => !o.why || o.name === subVal(props.featSlot)).map((o) => o.name))
</script>
<template>
  <q-select v-if="d" :model-value="subVal(featSlot)" dense outlined options-dense :options="opts" :label="subVal(featSlot) ? d.label : 'Choose a ' + d.label.toLowerCase()" :use-input="d.kind === 'lore'" :new-value-mode="d.kind === 'lore' ? 'add-unique' : undefined" style="min-width:170px" :color="subVal(featSlot) ? 'primary' : 'warning'" :label-color="subVal(featSlot) ? undefined : 'warning'" @update:model-value="setSub(featSlot, $event)" @click.stop />
</template>
