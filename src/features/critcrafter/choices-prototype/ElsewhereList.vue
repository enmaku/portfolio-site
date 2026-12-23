<script setup>
// PROTOTYPE (#669) take C: the planner's reminder of choices that are made elsewhere, each with a "Go there" link.
import { state } from '../editor-prototype/store.js'
import { cx, elsewhereTodos } from './choices.js'
function go(t) {
  state.refTabReq = t.kind === 'spells' ? 'Spells' : t.kind === 'sub' ? 'Feats' : 'Details'
  cx.flash = t.kind; setTimeout(() => { cx.flash = null }, 1600)
}
</script>
<template>
  <q-expansion-item v-if="elsewhereTodos.length" default-opened dense header-class="text-amber-4" :label="'To choose elsewhere (' + elsewhereTodos.length + ')'" icon="near_me">
    <q-list dense><q-item v-for="t in elsewhereTodos" :key="t.label" clickable @click="go(t)"><q-item-section><q-item-label>{{ t.label }}</q-item-label><q-item-label caption>on the {{ t.where }}</q-item-label></q-item-section><q-item-section side><q-icon name="arrow_forward" size="16px" /></q-item-section></q-item></q-list>
  </q-expansion-item>
</template>
