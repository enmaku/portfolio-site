<script setup>
// #697: the per-user editor options, in the Settings panel.
import { options, optionsNote } from './account.js'
import NoPbPill from '../shell/NoPbPill.vue'
</script>
<template>
  <div class="cc-label">Editor options</div>
  <div class="text-caption text-grey-5 q-mb-sm">{{ optionsNote }}</div>
  <q-list dark separator><q-item tag="label" tabindex="-1" class="q-px-none">
    <q-item-section><q-item-label class="row items-center no-wrap">Attach spells to any item<NoPbPill /></q-item-label><q-item-label caption class="text-grey-5">Adds Attach spells to each item's … menu on the Gear tab, to turn any item into a staff or wand. Staves and wands from the rules, and items that already have spells attached, work either way.</q-item-label></q-item-section>
    <q-item-section side top><q-toggle aria-label="Attach spells to any item" v-model="options.attachSpells" color="teal" /></q-item-section>
  </q-item></q-list>
</template>
