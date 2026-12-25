<script setup>
// Edit icon -> arbitrary modifier for that stat. One number; 0 or Remove clears it.
import { ref, computed, watch } from 'vue'
import { state, engine, fmt, setModifier } from '../store/index.js'
const row = computed(() => engine.value.byKey[state.editing])
const cur = computed(() => state.overrides.find((o) => o.stat === state.editing)?.delta || 0)
const val = ref(0)
watch(() => state.editing, () => { val.value = cur.value })
const base = computed(() => (row.value ? row.value.value - cur.value : 0))
function save() { setModifier(state.editing, Number(val.value) || 0, row.value.label); state.editing = null }
</script>
<template>
  <q-dialog aria-label="Edit modifier" :model-value="!!row" @hide="state.editing = null">
    <q-card v-if="row" class="tt-dialog-card" style="width:340px">
      <q-card-section><div class="cc-label">Edit modifier</div><div class="text-h6">{{ row.label }}</div></q-card-section>
      <q-card-section class="q-pt-none">
        <div class="text-grey-5 q-mb-sm">Calculated {{ fmt(base) }} + modifier = <b class="text-white">{{ base + (Number(val) || 0) }}</b></div>
        <q-input v-model.number="val" type="number" outlined autofocus label="Modifier (any number, can be negative)" @keyup.enter="save" />
      </q-card-section>
      <q-card-actions align="right"><q-btn v-if="cur" flat no-caps color="negative" label="Remove" @click="val = 0; save()" /><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps label="Save" @click="save" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
