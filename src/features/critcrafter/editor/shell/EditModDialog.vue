<script setup>
// Edit icon -> arbitrary modifier for that stat. One number and an optional note; 0 or Remove clears it. #881: the number is a
// whole one (the saved format keeps no fractions) and the preview shows the number that will save, not the one typed; a 0 that
// would take a note with it says so instead of dropping it quietly.
import { ref, computed, watch } from 'vue'
import { state, engine, fmt, setModifier } from '../store/index.js'
import { modDraft } from './modDraft.js'
const row = computed(() => engine.value.byKey[state.editing])
const saved = computed(() => state.overrides.find((o) => o.stat === state.editing))
const cur = computed(() => saved.value?.delta || 0)
const val = ref(0)
const note = ref('')
watch(() => state.editing, () => { val.value = cur.value; note.value = saved.value?.note || '' })
const base = computed(() => (row.value ? row.value.value - cur.value : 0))
const draft = computed(() => modDraft(val.value, note.value))
function save() {
  const { amount, note: kept } = draft.value
  // A line named by something else (an import's match) keeps its name while its number stays.
  setModifier(state.editing, amount, row.value.label, amount === cur.value ? saved.value?.label : undefined, kept)
  state.editing = null
}
</script>
<template>
  <q-dialog aria-label="Edit modifier" :model-value="!!row" @hide="state.editing = null">
    <q-card v-if="row" class="tt-dialog-card" style="width:340px">
      <q-card-section><div class="cc-label">Edit modifier</div><div class="text-h6">{{ row.label }}</div></q-card-section>
      <q-card-section class="q-pt-none">
        <!-- #1041: a damage modifier is only the flat part of the damage, so the whole damage is what's shown. -->
        <div v-if="row.damageWith" class="text-grey-5 q-mb-sm">Damage <b class="text-white">{{ row.damageWith(base + draft.amount) }}</b><div class="text-caption">The modifier changes the flat part (calculated {{ fmt(base) }}).</div></div>
        <div v-else class="text-grey-5 q-mb-sm">Calculated {{ fmt(base) }} + modifier = <b class="text-white">{{ base + draft.amount }}</b></div>
        <q-input v-model.number="val" type="number" step="1" outlined autofocus label="Modifier (whole number, can be negative)" @keyup.enter="save" />
        <q-input v-model="note" outlined class="q-mt-sm" label="Note (optional)" @keyup.enter="save" />
        <div v-for="w in draft.warnings" :key="w" class="text-warning text-caption q-mt-xs" role="status">{{ w }}</div>
      </q-card-section>
      <q-card-actions align="right"><q-btn v-if="cur" flat no-caps color="negative" label="Remove" @click="val = 0; save()" /><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps label="Save" @click="save" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
