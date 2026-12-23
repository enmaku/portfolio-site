<script setup>
// PROTOTYPE (#669) take C: the spells a level adds, chosen from the Spells tab's "Learned by level" card.
import { ref } from 'vue'
import { cx, learnedAt, setLearned } from './choices.js'
import SpellLearn from './SpellLearn.vue'
const staged = ref([...learnedAt(cx.learnFor)])
function save() { setLearned(cx.learnFor, staged.value); cx.learnFor = null }
</script>
<template>
  <q-dialog :model-value="true" @hide="cx.learnFor = null">
    <q-card class="column no-wrap" style="width:760px;max-width:96vw;height:700px;max-height:92vh">
      <q-card-section class="row items-center q-pb-xs"><div class="text-h6 col">Level {{ cx.learnFor }} · Spellbook</div><q-btn flat round dense icon="close" @click="cx.learnFor = null" /></q-card-section>
      <div class="col" style="min-height:0"><SpellLearn v-model="staged" :level="cx.learnFor" /></div>
      <q-separator />
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="cx.learnFor = null" /><q-btn unelevated no-caps color="primary" label="Accept" @click="save" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
