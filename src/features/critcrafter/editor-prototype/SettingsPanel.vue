<script setup>
// PROTOTYPE (#668 decision): the settings panel behind the top bar's cog. Variant rules live here from now on. They are per
// character (Pathbuilder exports each as a flag on the build), so turning one on is an undo step like any other edit.
// Only automatic bonus progression is built in the prototype; the rest are placeholders for rules the MVP includes
// (GM Core character-affecting variant rules are inside the content boundary). Editor options below them are preferences
// for the user, not per character and not undo steps.
import { state } from './store.js'
import { setAbp } from '../gear-prototype/gear.js'
// #675: Free Archetype, Ancestry Paragon and Proficiency without level are live (variants-prototype/variants.js).
import { vs, setRule, dormantTake, RULES as VR } from '../variants-prototype/variants.js'
const RULES = [
  { key: 'abp', name: 'Automatic bonus progression', flag: 'abp', live: true,
    text: 'Potency, striking and resilient runes go away; their bonuses come with level instead. Property rune slots equal the automatic potency bonus.' },
  { key: 'freeArchetype', name: 'Free Archetype', flag: 'freeArchetype', live: true,
    text: 'An extra feat at 2nd level and every even level after, for archetype feats only.' },
  { key: 'ancestryParagon', name: 'Ancestry Paragon', flag: 'ancestryParagon', live: true,
    text: 'A second ancestry feat at 1st level, and one more at every odd level (3, 7, 11, 15, 19).' },
  { key: 'pwl', name: 'Proficiency without level', flag: 'addLevelToProficiency (off)', live: true,
    text: "Proficiency bonuses don't add your level: trained +2, expert +4, master +6, legendary +8." },
  // #673 (owner): Bulk house rules, off by default. Pathbuilder's export has no flag for them; they travel in CritCrafter's own format.
  { key: 'weightlessCoins', name: 'Weightless coins', flag: null, live: true,
    text: 'Coins count no Bulk, however many you carry.' },
  { key: 'noBulk', name: 'No bulk tracking', flag: null, live: true,
    text: "Bulk isn't tracked: you're never encumbered, there's no maximum, and the Gear tab shows no Bulk." },
]
const on = (r) => (r.key === 'abp' ? state.abp : !!state.variants[r.key])
const set = (r, v) => { if (r.key === 'abp') setAbp(v); else setRule(r.key, v) }
const kept = (k) => state.slots.filter((s) => s.offBy === k).length
// #673: Weightless coins can't be on while No bulk tracking is (turning that on turns it off).
const locked = (r) => r.key === 'weightlessCoins' && !!state.variants.noBulk
const fromImport = (k) => (state.variantsFromImport || []).includes(k)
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
                <q-item-label class="row items-center no-wrap"><span v-if="vs.variant === 'D' && VR[r.key]" class="q-mr-sm" :style="{ width: '14px', height: '14px', borderRadius: '3px', background: VR[r.key].color + '80', display: 'inline-block' }" />{{ r.name }}<q-badge v-if="r.flag === null" rounded color="red-8" text-color="white" class="q-ml-sm ep-nopb"><q-icon name="block" size="13px" class="q-mr-xs ep-nopb-icon" />PB<q-tooltip>Not included in Pathbuilder exports: Pathbuilder has no setting for it.</q-tooltip></q-badge><q-badge v-if="!r.live" outline color="grey-6" class="q-ml-sm" label="Placeholder" /></q-item-label>
                <q-item-label caption class="text-grey-5">{{ r.text }}</q-item-label>
                <q-item-label v-if="fromImport(r.key)" caption class="text-info">Turned on by the import: the Pathbuilder export has {{ VR[r.key].name }} slots.</q-item-label>
                <q-item-label v-if="!on(r) && VR[r.key] && kept(r.key)" caption :class="dormantTake() ? 'text-grey-4' : 'text-warning'">{{ kept(r.key) }} pick{{ kept(r.key) > 1 ? 's' : '' }} {{ dormantTake() ? 'dormant: turn it back on to use them again' : 'kept and flagged in Needs attention' }}</q-item-label>
                <div v-if="r.key === 'pwl' && on(r)" class="row items-center no-wrap q-mt-xs" @click.stop.prevent>
                  <span class="text-caption text-grey-5 q-mr-sm">Untrained</span>
                  <q-btn-toggle v-model="vs.untrained" dense no-caps unelevated size="sm" toggle-color="teal" color="grey-9" :options="[{ label: '−2 (GM Core)', value: -2 }, { label: '+0 (as Pathbuilder)', value: 0 }]" />
                </div>
              </q-item-section>
              <q-item-section side top>
                <!-- #673: the locked reason is a tooltip, not a caption line, so the row doesn't change height. The wrapper takes the
                     hover, since a disabled toggle ignores the pointer. -->
                <div><q-toggle :model-value="on(r)" :disable="!r.live || locked(r)" color="teal" @update:model-value="(v) => set(r, v)" /><q-tooltip v-if="locked(r)">Off while No bulk tracking is on</q-tooltip></div>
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
                <q-item-label class="row items-center no-wrap">Attach spells to any item<q-badge rounded color="red-8" text-color="white" class="q-ml-sm ep-nopb"><q-icon name="block" size="13px" class="q-mr-xs ep-nopb-icon" />PB<q-tooltip>Not included in Pathbuilder exports: Pathbuilder has no setting for it.</q-tooltip></q-badge></q-item-label>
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
<style scoped>
/* #673: a "no" symbol and "PB" pill on settings that the Pathbuilder export can't carry. */
.ep-nopb { font-weight: 700; cursor: help; }
/* Material Icons has one weight, so a thin stroke thickens the glyph. */
.ep-nopb-icon { -webkit-text-stroke: 0.9px currentColor; }
</style>
