<script setup>
// The character's activities, each opening to its rules text, and a runesmith's runic repertoire.
import { computed } from 'vue'
import { engine as e, view } from '../store/index.js'
import { activities } from '../store/rulesText.js'
import ReadButton from './ReadButton.vue'
const list = computed(() => (view.value ? activities(view.value) : []))
const repertoire = computed(() => view.value?.sheet.repertoire)
const noteOf = (r) => [r.level ? `Level ${r.level} rune` : null, r.from, r.tattoo ? 'tattooed' : null].filter(Boolean).join(' · ')
</script>
<template>
  <div class="cc-label">From your character</div>
  <q-list dense separator>
    <q-expansion-item v-for="a in list" :key="a.id" dense header-class="ep-hitcard" role="listitem" :toggle-aria-label="`${a.name}, ${a.from}, ${a.cost}`">
      <template #header><q-item-section>{{ a.name }}<q-item-label caption>{{ a.from }}</q-item-label></q-item-section><q-item-section side><q-chip dense outline>{{ a.cost }}</q-chip></q-item-section></template>
      <div class="q-px-md q-pb-sm text-grey-4" style="white-space:pre-line">{{ a.text }}</div>
    </q-expansion-item>
  </q-list>
  <template v-if="repertoire">
    <div class="cc-label q-mt-sm">Runic repertoire · up to {{ repertoire.etched }} etched</div>
    <q-list dense separator aria-label="Runic repertoire">
      <q-item v-for="r in repertoire.runes" :key="r.id" dense>
        <q-item-section>{{ r.name }}<q-item-label caption>{{ noteOf(r) }}</q-item-label></q-item-section>
        <q-item-section side><ReadButton :of="r.id" :name="r.name" /></q-item-section>
      </q-item>
    </q-list>
  </template>
  <div class="cc-label q-mt-sm">Basic</div><div class="text-grey-5">{{ e.basic.join(' · ') }}</div>
</template>
