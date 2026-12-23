<script setup>
// PROTOTYPE (#668 decision): the settings panel behind the top bar's cog. Variant rules live here from now on. They are per
// character (Pathbuilder exports each as a flag on the build), so turning one on is an undo step like any other edit.
// Only automatic bonus progression is built in the prototype; the rest are placeholders for rules the MVP includes
// (GM Core character-affecting variant rules are inside the content boundary). Editor options below them are preferences
// for the user, not per character and not undo steps.
import { state } from './store.js'
import { setAbp } from '../gear-prototype/gear.js'
const RULES = [
  { key: 'abp', name: 'Automatic bonus progression', flag: 'abp', live: true,
    text: 'Potency, striking and resilient runes go away; their bonuses come with level instead. Property rune slots follow level too.' },
  { key: 'freeArchetype', name: 'Free Archetype', flag: 'freeArchetype',
    text: 'An extra feat at every even level, for archetype feats only.' },
  { key: 'ancestryParagon', name: 'Ancestry Paragon', flag: 'ancestryParagon',
    text: 'Extra ancestry feats as you level.' },
  { key: 'dualClass', name: 'Dual-class characters', flag: 'dualClass',
    text: 'A second class at level 1, with its features and feats.' },
  { key: 'gradualBoosts', name: 'Gradual ability boosts', flag: 'gradualAbilityBoost',
    text: 'Ability boosts arrive one at a time across levels instead of four at once.' },
  { key: 'pwl', name: 'Proficiency without level', flag: 'addLevelToProficiency (off)',
    text: "Proficiency bonuses don't add your level." },
  { key: 'stamina', name: 'Stamina', flag: 'useStamina',
    text: 'Hit Points split into Stamina and Resolve.' },
]
const on = (r) => (r.key === 'abp' ? state.abp : !!state.variants[r.key])
const set = (r, v) => { if (r.key === 'abp') setAbp(v) }
</script>
<template>
  <q-dialog v-model="state.settingsOpen" position="right" full-height>
    <q-card dark class="column no-wrap" style="width: 440px; max-width: 92vw; height: 100%">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <q-icon name="settings" size="22px" class="q-mr-sm" /><div class="text-h6 col">Settings</div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="state.settingsOpen = false"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-separator dark />
      <q-scroll-area class="col">
        <q-card-section>
          <div class="cc-label">Variant rules</div>
          <div class="text-caption text-grey-5 q-mb-sm">For this character. Saved with it and in its Pathbuilder export.</div>
          <q-list dark separator>
            <q-item v-for="r in RULES" :key="r.key" tag="label" :class="r.live ? '' : 'ep-setting--soon'">
              <q-item-section>
                <q-item-label class="row items-center no-wrap">{{ r.name }}<q-badge v-if="!r.live" outline color="grey-6" class="q-ml-sm" label="Placeholder" /></q-item-label>
                <q-item-label caption class="text-grey-5">{{ r.text }}</q-item-label>
              </q-item-section>
              <q-item-section side top>
                <q-toggle :model-value="on(r)" :disable="!r.live" color="teal" @update:model-value="(v) => set(r, v)" />
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <div class="cc-label">Editor options</div>
          <div class="text-caption text-grey-5 q-mb-sm">For you, on every character.</div>
          <q-list dark separator>
            <q-item tag="label">
              <q-item-section>
                <q-item-label>Attach spells to any item</q-item-label>
                <q-item-label caption class="text-grey-5">Adds Attach spells to each item's … menu on the Gear tab, to turn any item into a staff or wand. Staves and wands from the rules, and items that already have spells attached, work either way.</q-item-label>
              </q-item-section>
              <q-item-section side top><q-toggle v-model="state.options.attachSpells" color="teal" /></q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-scroll-area>
    </q-card>
  </q-dialog>
</template>
