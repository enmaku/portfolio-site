<script setup>
// #668: the Gear tab is about how things are carried and stored.
// Three sections: Worn and held, Carried, Not carried. A container is an expansion row in its section, opening onto its
// contents. Held/worn/raised toggles live on the Weapons and Defense tabs: clicking a weapon, armor, shield, held or worn
// item here jumps there and flashes it; other items open their details. Drag a row onto a section or a container to move
// it. The only toggle left here is the invest gem.
import { computed } from 'vue'
import { state } from '../store/index.js'
import { gs, stash, dropInto } from './gear.js'
import GearSummary from './GearSummary.vue'
import GearRow from './GearRow.vue'
const inUse = (g) => g.on || g.worn || g.invested
const loose = computed(() => state.gear.filter((g) => !g.in))
const groups = computed(() => [
  { key: 'use', label: 'Worn and held', items: loose.value.filter(inUse), dest: null },
  { key: 'loose', label: 'Carried', items: loose.value.filter((g) => !inUse(g)), dest: null },
  { key: 'stash', label: 'Not carried', items: stash(), dest: 'stash', note: state.variants.noBulk ? '' : "doesn't count toward Bulk" }, // #673: moot with No bulk tracking
])
import HitButton from '../a11y/HitButton.vue'
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <div>
    <div class="cc-card q-mb-sm"><GearSummary /></div>
    <div data-edit class="row items-center q-mb-sm"><q-btn unelevated no-caps color="primary" icon="add" label="Add item" @click="gs.picker = { mode: 'buy' }" /><q-space /><span class="text-caption text-grey-6">Drag items, or use their … menu, to move them.</span></div>
    <div v-roving role="group" aria-label="Items">
    <q-expansion-item v-for="gr in groups" :key="gr.key" :default-opened="gr.key !== 'stash'" dense dark class="cc-card q-mb-sm" :class="{ 'ep-drop': gs.over === gr.key }" header-class="q-px-sm ep-hitcard"
      @dragover.prevent="gs.drag && (gs.over = gr.key)" @drop.prevent="dropInto(gr.dest)">
      <template #header="{ expanded }">
        <q-item-section><div class="row items-center no-wrap"><q-icon v-if="gr.dest === 'stash'" name="warehouse" class="q-mr-xs text-grey-5" /><HitButton :aria-expanded="expanded"><b>{{ gr.label }}</b></HitButton>
          <span class="text-caption text-grey-5 q-ml-sm">{{ gr.items.length }} items{{ gr.note ? ' · ' + gr.note : '' }}</span></div></q-item-section>
        <q-item-section v-if="gr.dest === 'stash'" side @click.stop @keyup.stop><q-btn data-edit dense flat round size="sm" icon="add" aria-label="Add an item to Not carried" @click="gs.picker = { mode: 'buy', into: 'stash' }"><q-tooltip>Add an item to Not carried</q-tooltip></q-btn></q-item-section>
      </template>
      <q-list role="group" dense separator>
        <GearRow v-for="g in gr.items" :key="g.uid" :it="g" />
        <q-item v-if="!gr.items.length" role="note"><q-item-section class="text-grey-6">Nothing here.</q-item-section></q-item>
      </q-list>
    </q-expansion-item>
    </div>
  </div>
</template>
