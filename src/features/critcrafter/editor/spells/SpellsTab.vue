<script setup>
// #662: the Spells tab.
import { ref, watch } from 'vue'
import SpellSections from './SpellSections.vue'
import { sp, byKey, SOURCE_KINDS, addSource, updateSource } from './spells.js'
import { state } from '../store/index.js'
const edit = ref(false)
const adding = ref(false)
const blank = () => ({ name: '', kind: 'charges', tradition: 'arcane', abil: 'Int', charges: 2 })
const f = ref(blank())
const editing = ref(null) // the custom source being edited, or null when adding
function start() { editing.value = null; f.value = blank(); adding.value = true }
watch(() => sp.editSource, (k) => { if (!k) return; const c = byKey(k); editing.value = c; f.value = { name: c.name, kind: c.sourceKind, tradition: c.tradition, abil: c.abil, charges: c.charges }; adding.value = true; sp.editSource = null })
function save() { if (editing.value) updateSource(editing.value, f.value); else { addSource(f.value); edit.value = true } adding.value = false }
</script>
<template>
  <div>
    <div style="padding-bottom:140px"><SpellSections :edit="edit" /></div>
    <!-- Floating actions over the Spells column (rightmost in every layout); fixed inside the q-layout container, so always reachable while scrolling. -->
    <div class="cc-spell-fabs column items-center q-gutter-y-sm">
      <q-btn v-if="edit" fab-mini color="primary" icon="add" aria-label="Add a custom spellcasting source" @click="start"><q-tooltip anchor="center left" self="center right">Add a custom spellcasting source</q-tooltip></q-btn>
      <q-btn data-edit fab :color="edit ? 'amber-8' : 'primary'" :text-color="edit ? 'black' : 'white'" icon="edit" aria-label="Edit spells" :aria-pressed="edit" @click="edit = !edit"><q-tooltip anchor="center left" self="center right">{{ edit ? 'Done editing' : 'Edit spells' }}</q-tooltip></q-btn>
    </div>
    <q-dialog :aria-label="editing ? `Edit ${editing.name}` : 'Add a custom spellcasting source'" v-model="adding">
      <q-card style="width:440px;max-width:94vw" class="tt-dialog-card">
        <q-card-section class="row items-center q-pb-none"><div class="text-h6 col">{{ editing ? 'Edit ' + editing.name : 'Add a custom spellcasting source' }}</div><q-btn flat round dense icon="close" aria-label="Close" v-close-popup /></q-card-section>
        <q-card-section class="column q-gutter-sm">
          <q-input v-model="f.name" dense outlined autofocus label="Name" placeholder="House-rule caster, scroll case..." />
          <q-select v-model="f.kind" dense outlined emit-value map-options :options="SOURCE_KINDS" label="Kind" :disable="!!editing" :hint="editing ? 'The kind is fixed once added; delete and re-add to change it.' : undefined" />
          <q-input v-if="f.kind === 'charges' || f.kind === 'uses'" v-model.number="f.charges" type="number" min="1" dense outlined :label="f.kind === 'charges' ? 'Charges per day' : 'Uses per day'" />
          <div class="row q-gutter-sm"><q-select v-model="f.tradition" dense outlined class="col" :options="['arcane', 'divine', 'occult', 'primal']" label="Tradition" />
            <q-select v-model="f.abil" dense outlined class="col" :options="['Int', 'Wis', 'Cha']" label="Ability" /></div>
          <div v-if="!editing && state.options.attachSpells" class="text-caption text-grey-5"><q-icon name="bolt" class="q-mr-xs" />For an item you carry, use <b>Attach spells</b> in its … menu on the Gear tab instead: it follows the item.</div>
          <div class="text-caption text-grey-6">Custom sources are yours: they are not checked against the rules, and you can delete them in Edit mode.</div>
        </q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps :label="editing ? 'Save' : 'Add'" :disable="!f.name.trim()" @click="save" /></q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<style scoped>
.cc-spell-fabs { position: fixed; right: 24px; bottom: 24px; z-index: 2000; }
</style>
