<script setup>
// #663: A pet's choices as rows (the mobile "Your choices" list, desktop density): label, answer or an amber
// "Not chosen", planned rows dimmed with their level. A row opens the choice dialog (layouts A and B).
import { computed } from 'vue'
import { choicesFor, openChoice } from './pets.js'
const props = defineProps({ pet: { type: String, required: true }, hideName: Boolean })
const rows = computed(() => choicesFor(props.pet).filter((r) => !(props.hideName && r.key === 'name')))
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-list v-roving role="group" aria-label="Choices" dense>
    <q-item v-for="r in rows" :key="r.key" clickable role="button" :class="r.status === 'planned' ? 'text-grey-6' : ''" :inset-level="r.sub ? 0.4 : 0" @click="openChoice(r.pet, r.key)">
      <q-item-section><q-item-label caption>{{ r.label }}<template v-if="r.level > 1"> · level {{ r.level }}</template><template v-if="r.status === 'planned'"> · planned</template><template v-if="r.imported && r.value && r.kind !== 'name'"> · imported</template></q-item-label>
        <q-item-label :class="r.status === 'todo' ? 'text-warning' : ''">{{ r.value && !r.short ? r.value : r.value ? r.value + ' · choose more' : r.status === 'planned' ? 'Not chosen yet' : 'Not chosen' }}</q-item-label></q-item-section>
      <q-item-section v-if="r.daily" side><q-chip dense outline size="sm" label="daily" /></q-item-section>
      <q-item-section side><q-icon :name="r.kind === 'info' ? 'info' : r.status === 'todo' ? 'radio_button_unchecked' : r.status === 'planned' ? 'schedule' : 'check'" :color="r.status === 'todo' ? 'warning' : r.status === 'ok' && r.kind !== 'info' ? 'positive' : 'grey-6'" size="18px" /></q-item-section>
    </q-item>
  </q-list>
</template>
