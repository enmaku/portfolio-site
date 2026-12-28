<script setup>
// (#668 decision): the settings panel behind the top bar's cog. Variant rules live here from now on. They are per
// character (Pathbuilder exports each as a flag on the build), so turning one on is an undo step like any other edit.
// Editor options below them are preferences
// for the user, not per character and not undo steps.
import { computed } from 'vue'
import { state } from '../store/index.js'
import NoPbPill from './NoPbPill.vue'
import OptionsList from '../account/OptionsList.vue'
import { LICENCES_PATH } from '../../licences/notices.js' // #804
import { untrained, setRule, keptPicks, RULES as VR } from '../plan/variants.js'
import { RULES } from './settingsRules.js'
const on = (r) => (r.key === 'abp' ? state.abp : !!state.variants[r.key])
const set = (r, v) => setRule(r.key, v)
const kept = keptPicks
// #673: Weightless coins can't be on while No bulk tracking is (turning that on turns it off).
const locked = (r) => r.key === 'weightlessCoins' && !!state.variants.noBulk
// #981: the row is a label, and the browser would forward a click on its text to the first control inside it (under
// Proficiency without level, the Untrained −2 button). So the row toggles its rule itself. The toggle stops its own clicks.
const onRowClick = (e, r) => { e.preventDefault(); if (!ro.value && !locked(r)) set(r, !on(r)) }
// #988: the sentence explaining the lock, in the No bulk tracking row's caption. A disabled switch is out of the tab order and
// a tooltip needs a pointer, so the row that causes the lock and the switch it locks both point at it ('settings-bulk-lock').
const describedBy = (r) => (locked(r) || (r.key === 'noBulk' && on(r)) ? 'settings-bulk-lock' : undefined)
const fromImport = (k) => (state.variantsFromImport || []).includes(k)
import { ro } from '../viewerLink/view.js' // #709
// #996: a Viewer link lists only the rules that are on. With none on it says so, rather than leaving the sentence above
// an empty list.
const visible = computed(() => (ro.value ? RULES.filter(on) : RULES))
</script>
<template>
  <q-dialog aria-label="Settings" v-model="state.settingsOpen" position="right" full-height>
    <q-card dark class="column no-wrap" style="width: 440px; max-width: 92vw; height: 100%">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <q-icon name="settings" size="22px" class="q-mr-sm" /><div class="text-h6 col">Settings</div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="state.settingsOpen = false"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-separator dark />
      <q-scroll-area class="col">
        <q-card-section>
          <div class="cc-label">Variant rules</div>
          <div v-if="ro && !visible.length" class="text-caption text-grey-6 q-mb-sm">No variant rules.</div>
          <div v-else class="text-caption text-grey-5 q-mb-sm">{{ ro ? 'The rules this character uses.' : 'For this character. Saved with it and in its Pathbuilder export.' }}</div>
          <q-list v-if="visible.length" dark separator>
            <q-item v-for="r in visible" :key="r.key" :tag="ro ? 'div' : 'label'" tabindex="-1" @click="onRowClick($event, r)">
              <q-item-section>
                <q-item-label class="row items-center no-wrap"><span v-if="VR[r.key]" class="q-mr-sm" :style="{ width: '14px', height: '14px', borderRadius: '3px', background: VR[r.key].color + '80', display: 'inline-block' }" />{{ r.name }}<NoPbPill v-if="r.flag === null" /></q-item-label>
                <q-item-label caption class="text-grey-5">{{ r.text }}</q-item-label>
                <q-item-label v-if="fromImport(r.key)" caption class="text-info">Turned on by the import: the Pathbuilder export has {{ VR[r.key].name }} slots.</q-item-label>
                <q-item-label v-if="!on(r) && kept(r.key)" caption class="text-grey-4">{{ kept(r.key) }} pick{{ kept(r.key) > 1 ? 's' : '' }} dormant: turn it back on to use them again</q-item-label>
                <!-- #988: why Weightless coins is locked, in visible text so the keyboard and a touch screen find it too. The
                     locked switch points here with aria-describedby. It sits on this row, not the locked one, so that row's
                     height stays put (#673). -->
                <q-item-label v-if="r.key === 'noBulk' && on(r)" id="settings-bulk-lock" caption class="text-grey-4">Weightless coins is off while this is on.</q-item-label>
                <div v-if="r.key === 'pwl' && on(r)" class="row items-center no-wrap q-mt-xs" role="presentation" @click.stop.prevent @keyup.stop>
                  <span class="text-caption text-grey-5 q-mr-sm">Untrained<NoPbPill v-if="untrained === -2" tip="Pathbuilder has no −2 for untrained. Its Pathbuilder-compatible exports can't include it." /></span>
                  <span v-if="ro" class="text-caption">{{ untrained === -2 ? '−2 (GM Core)' : '+0 (as Pathbuilder)' }}</span>
                  <!-- #982: the row is a <label>, so each button names itself; otherwise the −2 button takes the whole row's text. -->
                  <q-btn-toggle v-else v-model="untrained" role="group" aria-label="Untrained" dense no-caps unelevated size="sm" toggle-color="teal" color="grey-9" :options="[{ label: '−2 (GM Core)', value: -2 }, { label: '+0 (as Pathbuilder)', value: 0 }].map((o) => ({ ...o, attrs: { 'aria-label': o.label } }))" />
                </div>
              </q-item-section>
              <q-item-section v-if="!ro" side top>
                <!-- #673: the locked reason is a tooltip, not a caption line, so the row doesn't change height. The wrapper takes the
                     hover, since a disabled toggle ignores the pointer. #988: a tooltip needs a pointer, so the switch describes
                     itself with the reason in the No bulk tracking row's caption. -->
                <div><q-toggle data-edit :aria-label="r.name" :model-value="on(r)" :disable="locked(r)" :aria-describedby="describedBy(r)" color="teal" @update:model-value="(v) => set(r, v)" /><q-tooltip v-if="locked(r)">Off while No bulk tracking is on</q-tooltip></div>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <OptionsList />
        </q-card-section>
        <q-card-section class="q-pt-none">
          <q-btn flat dense no-caps icon="open_in_new" label="Licences and credits" :to="LICENCES_PATH" target="_blank" />
        </q-card-section>
      </q-scroll-area>
    </q-card>
  </q-dialog>
</template>
