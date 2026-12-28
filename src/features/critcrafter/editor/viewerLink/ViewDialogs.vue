<script setup>
// #709: save a copy (name, then where, as on a first save), and a choice shown without its picker.
import { computed } from 'vue'
import { lib } from '../library/library.js'
import { state, slotText, petName, optionsFor } from '../store/index.js'
import { choicesFor } from '../pets/pets.js'
import { DETAIL_FIELDS } from '../plan/details.js'
import { shownDetails } from '../store/plan.js'
import { view, ro, saveCopy } from './view.js'
const slot = computed(() => (ro.value && !state.petChoice && state.picking && state.slots.find((s) => s.id === state.picking)) || null)
const pet = computed(() => (ro.value && state.petChoice && choicesFor(state.petChoice.pet).find((r) => r.key === state.petChoice.key)) || null)
const info = computed(() => {
  if (pet.value) { const names = String(pet.value.value || '').split(', '); return { title: `${petName(pet.value.pet)} · ${pet.value.label}`, value: pet.value.value, text: pet.value.text || (pet.value.options || []).filter((o) => names.includes(o.name)).map((o) => o.fx).join(' ') } }
  const s = slot.value; if (!s) return null
  const cur = ['feat', 'pick'].includes(s.kind) ? optionsFor(s).find((o) => o.name === s.value) : null
  return { title: `Level ${s.level} · ${s.label}`, value: s.kind === 'details' ? '' : slotText(s), text: cur?.text(), traits: cur?.traits, sub: s.kind === 'feat' && cur?.lvl ? `Feat ${cur.lvl} · ${cur.src}` : '', details: s.kind === 'details' }
})
const close = () => { state.picking = null; state.petChoice = null }
</script>
<template>
  <q-dialog :aria-label="info?.title" :model-value="!!info" @update:model-value="close"><q-card v-if="info" class="tt-dialog-card" style="width:460px">
    <q-card-section class="row items-center no-wrap q-pb-sm"><div class="cc-label col">{{ info.title }}</div><q-btn flat round dense icon="close" aria-label="Close" @click="close" /></q-card-section>
    <q-card-section class="q-pt-none">
      <template v-if="info.details"><div v-for="[k, l] in DETAIL_FIELDS.filter(([k]) => shownDetails[k])" :key="k" class="row no-wrap q-mb-xs"><div class="text-grey-6" style="width:130px">{{ l }}</div><div class="col">{{ shownDetails[k] }}</div></div></template>
      <template v-else><div class="text-h6">{{ info.value || 'Not chosen' }}</div><div v-if="info.sub" class="text-caption text-grey-5">{{ info.sub }}</div>
        <div v-if="info.traits?.length" class="q-my-xs"><q-chip v-for="t in info.traits" :key="t" dense outline size="sm">{{ t }}</q-chip></div>
        <div v-if="info.text" class="text-grey-4 q-mt-sm" style="white-space:pre-line">{{ info.text }}</div></template>
    </q-card-section>
  </q-card></q-dialog>

  <q-dialog aria-label="Save a copy" v-model="view.copying"><q-card class="tt-dialog-card" style="width:480px">
    <q-card-section class="row items-center"><div class="text-h6">Save a copy</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="view.copying = false" /></q-card-section>
    <q-card-section class="q-pt-none">
      <div class="q-mb-md">The copy is yours to edit. It doesn't follow later changes to the original. It starts fresh: no table state (HP, conditions, slots), so it opens at full hit points, with no conditions or slot marks.</div>
      <q-input v-model="view.name" dense outlined autofocus label="Name" placeholder="Unnamed character" class="q-mb-md" />
      <div class="cc-label q-mb-xs">Where should it be saved?</div>
      <q-list role="group" aria-label="Where should it be saved?" bordered separator class="rounded-borders">
        <q-item clickable role="button" @click="saveCopy('browser')"><q-item-section avatar><q-icon name="computer" /></q-item-section><q-item-section><q-item-label>Save in this browser</q-item-label><q-item-label caption>Only on this device. Clearing this browser's site data deletes it.</q-item-label></q-item-section></q-item>
        <q-item clickable role="button" @click="saveCopy('cloud')"><q-item-section avatar><q-icon name="cloud" /></q-item-section><q-item-section><q-item-label>Save to cloud</q-item-label><q-item-label caption>{{ lib.signedIn ? 'On every device you sign in on, with a viewer link to share.' : 'Sign in to save to the cloud.' }}</q-item-label></q-item-section></q-item>
      </q-list>
    </q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="view.copying = false" /></q-card-actions>
  </q-card></q-dialog>
</template>
