<script setup>
// The planner: every level's choices. Future levels are dimmed (planned, not yet applied).
import { state, slotStatus, slotText, petName } from './store.js'
import { choicesFor, petIds, openChoice, ICON, iconTint, STATUS_ICON } from '../pets-prototype/pets.js'
defineProps({ levelOnly: { type: Number, default: 0 } })
// #663: in layouts A and C the planner also lists each pet's choices at their level (B gives each pet its own plan).
const petRows = () => (state.petVariant === 'B' ? [] : petIds().flatMap((id) => choicesFor(id).filter((r) => r.kind !== 'name' && !r.sub)))
const levels = () => [...new Set([...state.slots.map((s) => s.level), ...petRows().map((r) => r.level)])].sort((a, b) => a - b)
const openPet = (r) => (state.petVariant === 'C' ? (state.petBuilder = r.pet) : openChoice(r.pet, r.key))
const icon = (st) => ({ ok: 'check', todo: 'radio_button_unchecked', unmet: 'warning', unchecked: 'warning', unsupported: 'extension' }[st])
const color = (st) => ({ ok: 'positive', todo: 'grey-6', unmet: 'warning', unchecked: 'warning', unsupported: 'info' }[st])
</script>
<template>
  <q-list dense>
    <template v-for="lv in levels().filter((l) => !levelOnly || l === levelOnly)" :key="lv">
      <q-item-label header class="text-primary text-center text-weight-bold">Level {{ lv }}<span v-if="lv > state.level" class="text-grey-6"> · planned</span></q-item-label>
      <q-item v-for="s in state.slots.filter((x) => x.level === lv)" :key="s.id" clickable v-ripple :class="lv > state.level ? 'text-grey-6' : ''" @click="state.picking = s.id">
        <q-item-section><q-item-label caption>{{ s.label }}<template v-if="s.imported"> · imported</template><template v-if="slotStatus(s) === 'unsupported'"> · unsupported</template></q-item-label><q-item-label>{{ slotText(s) || 'Not selected' }}</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="icon(slotStatus(s))" :color="color(slotStatus(s))" size="18px" /></q-item-section>
      </q-item>
      <q-item v-for="r in petRows().filter((x) => x.level === lv)" :key="r.pet + r.key" clickable v-ripple :class="lv > state.level ? 'text-grey-6' : ''" @click="openPet(r)">
        <q-item-section><q-item-label caption><q-icon :name="ICON[r.pet]" size="13px" :class="iconTint(r.pet)" /> {{ petName(r.pet) }} · {{ r.label.replace(/ \(.*\)$/, '') }}</q-item-label><q-item-label>{{ r.value || 'Not selected' }}</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="r.kind === 'info' ? 'info' : STATUS_ICON[r.status]" :color="r.status === 'todo' ? 'warning' : r.status === 'ok' && r.kind !== 'info' ? 'positive' : 'grey-6'" size="18px" /></q-item-section>
      </q-item>
    </template>
  </q-list>
</template>
