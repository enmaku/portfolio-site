<script setup>
// #695: one character's actions: Move to folder, Move to cloud / this browser,
// Duplicate, viewer link (cloud only), and the red trash can (final delete, confirmed).
import { lib, move, saveAsCopy, whereLabel, characterName } from './library.js'
import ExpMenuItems from '../exporting/ExpMenuItems.vue' // #699
const props = defineProps({ c: { type: Object, required: true }, dense: Boolean })
const other = () => (props.c.where === 'cloud' ? 'browser' : 'cloud')
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <div class="row no-wrap items-center" @click.stop @keyup.stop>
    <q-btn flat round dense icon="more_vert" :aria-label="`${characterName(c)}: more actions`">
      <q-menu anchor="bottom right" self="top right">
        <q-list v-roving role="none" dense style="min-width:230px">
          <q-item v-close-popup role="menuitem" clickable @click="lib.dlg = { kind: 'folder', id: c.id }"><q-item-section avatar><q-icon name="drive_file_move" /></q-item-section><q-item-section>Move to folder…</q-item-section></q-item>
          <q-item v-close-popup role="menuitem" clickable @click="move(c.id, other())">
            <q-item-section avatar><q-icon :name="c.where === 'cloud' ? 'computer' : 'cloud_upload'" /></q-item-section>
            <q-item-section>Move to {{ whereLabel(other()).toLowerCase() }}<q-item-label v-if="c.where === 'cloud'" caption>Its viewer link stops working</q-item-label></q-item-section>
          </q-item>
          <q-item v-close-popup role="menuitem" clickable @click="saveAsCopy(c.id)"><q-item-section avatar><q-icon name="content_copy" /></q-item-section><q-item-section>Duplicate</q-item-section></q-item>
          <ExpMenuItems :c="c" />
        </q-list>
      </q-menu>
    </q-btn>
    <q-btn flat round dense icon="delete" color="negative" :aria-label="`Delete ${characterName(c)}`" @click="lib.dlg = { kind: 'del', id: c.id }"><q-tooltip>Delete</q-tooltip></q-btn>
  </div>
</template>
