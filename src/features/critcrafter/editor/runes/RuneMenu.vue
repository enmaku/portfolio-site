<script setup>
// #704: the property-rune menu from #673 (Upgrade, Replace, Move, Remove), shared by the takes.
import { rs, hasUpgrade, removeRune } from './runes.js'
import { kindOf } from './runeRules.js'
const props = defineProps({ it: { type: Object, required: true }, x: { type: Object, required: true } })
const pick = () => { rs.pick = { uid: props.it.uid, slot: 'props', idx: props.x.i } }
const move = () => { rs.transfer = { uid: props.it.uid, slot: 'props', idx: props.x.i } }
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-btn flat round dense size="sm" icon="more_vert" :aria-label="x.name + ': rune menu'" @click.stop>
    <q-menu anchor="bottom right" self="top right"><q-list v-roving role="none" dense style="min-width:220px">
      <q-item v-if="hasUpgrade(kindOf(it), 'props', x.name)" v-close-popup role="menuitem" clickable @click="pick"><q-item-section avatar><q-icon name="upgrade" /></q-item-section><q-item-section>Upgrade…</q-item-section></q-item>
      <q-item v-close-popup role="menuitem" clickable @click="pick"><q-item-section avatar><q-icon name="autorenew" /></q-item-section><q-item-section>Replace…</q-item-section></q-item>
      <q-item v-close-popup role="menuitem" clickable @click="move"><q-item-section avatar><q-icon name="swap_horiz" /></q-item-section><q-item-section>Move to another item or a runestone…</q-item-section></q-item>
      <q-separator />
      <q-item v-close-popup role="menuitem" clickable @click="removeRune(it, 'props', x.i)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section class="text-negative">Remove</q-item-section></q-item>
    </q-list></q-menu>
  </q-btn>
</template>
