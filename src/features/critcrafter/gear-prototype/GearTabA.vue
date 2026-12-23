<script setup>
// PROTOTYPE (#668), take A "Where it is", the chosen take: the Gear tab is about how things are carried and stored.
// Worn and held first, then loose carried items, then one collapsible section per container (with its load), then Not
// carried. Held/worn/raised toggles live on the Weapons and Defense tabs: clicking a weapon, armor, shield, held or worn
// item here jumps there and flashes it. Other items open their details. Drag a row onto a section to move it there.
// The only toggle left here is the invest gem.
import { computed, ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import BulkVal from './BulkVal.vue'
import { gs, cat, fullName, containers, contents, stash, bulkOf, containerLoad, homeOf, goTo, moveItem, investable, toggleInvest, investedCount, INVEST_LIMIT } from './gear.js'
import GearSummary from './GearSummary.vue'
const inUse = (g) => g.on || g.worn || g.invested
const looseAll = computed(() => state.gear.filter((g) => !g.in))
const using = computed(() => looseAll.value.filter(inUse))
const carried = computed(() => looseAll.value.filter((g) => !inUse(g) && !cat(g).container))
const groups = computed(() => [
  { key: 'use', label: 'Worn and held', items: using.value, dest: null },
  { key: 'loose', label: 'Carried', items: carried.value, dest: null },
  ...containers().filter((c) => c.in !== 'stash').map((c) => ({ key: c.uid, label: c.name, box: c, items: contents(c), dest: c.uid })),
  { key: 'stash', label: 'Not carried', items: stash(), stash: true, dest: 'stash' },
])
// Drag and drop between sections
const dragging = ref(null)
const over = ref(null)
const byUid = (u) => state.gear.find((g) => g.uid === u)
function drop(gr) {
  const it = byUid(dragging.value)
  over.value = null; dragging.value = null
  if (!it || (it.in ?? null) === gr.dest) return
  moveItem(it, gr.dest)
}
</script>
<template>
  <div>
    <div class="cc-card q-mb-sm"><GearSummary /></div>
    <div class="row items-center q-mb-sm"><q-btn unelevated no-caps color="primary" icon="add" label="Add item" @click="gs.picker = { mode: 'buy' }" /><q-space /><span class="text-caption text-grey-6">Drag items between sections to move them.</span></div>
    <q-expansion-item v-for="gr in groups" :key="gr.key" :default-opened="!gr.stash" dense dark class="cc-card q-mb-sm" :class="{ 'ep-drop': over === gr.key }" header-class="q-px-sm"
      @dragover.prevent="dragging && (over = gr.key)" @dragleave.self="over === gr.key && (over = null)" @drop.prevent="drop(gr)">
      <template #header>
        <q-item-section><div class="row items-center no-wrap"><q-icon v-if="gr.box" name="backpack" class="q-mr-xs text-grey-5" /><q-icon v-if="gr.stash" name="warehouse" class="q-mr-xs text-grey-5" /><b>{{ gr.label }}</b>
          <span class="text-caption text-grey-5 q-ml-sm"><template v-if="gr.box"><BulkVal :v="containerLoad(gr.box)" :max="cat(gr.box).container.cap" />{{ cat(gr.box).container.extradimensional ? ' · doesn\'t count' : gr.box.worn && cat(gr.box).container.wornIgnores ? ' · worn, first 2 free' : '' }}</template><template v-else>{{ gr.stash ? "doesn't count toward Bulk" : gr.items.length + ' items' }}</template></span></div></q-item-section>
        <q-item-section v-if="gr.box || gr.stash" side @click.stop><q-btn dense flat round size="sm" icon="add" @click="gs.picker = { mode: 'buy', into: gr.box ? gr.box.uid : 'stash' }"><q-tooltip>Add an item {{ gr.box ? 'to ' + gr.box.name : 'to Not carried' }}</q-tooltip></q-btn></q-item-section>
        <q-item-section v-if="gr.box" side @click.stop><q-btn dense flat round size="sm" icon="more_horiz" @click="gs.detail = gr.box.uid"><q-tooltip>{{ gr.box.name }} details</q-tooltip></q-btn></q-item-section>
      </template>
      <q-list dense separator>
        <q-item v-for="g in gr.items" :key="g.uid" clickable class="q-px-sm" :style="dragging === g.uid ? 'opacity:.4' : ''" draggable="true" @dragstart="dragging = g.uid" @dragend="dragging = null; over = null" @click="goTo(g)">
          <q-item-section>
            <q-item-label :class="g.unsupported ? 'text-warning' : ''"><q-icon v-if="g.unsupported" name="extension" class="q-mr-xs"><q-tooltip>Unsupported entry, kept as imported</q-tooltip></q-icon>{{ fullName(g) }}<span v-if="g.qty > 1" class="text-grey-5"> × {{ g.qty }}</span></q-item-label>
            <q-item-label caption class="text-grey-5"><BulkVal v-if="cat(g).container" :v="containerLoad(g)" :max="cat(g).container.cap" /><BulkVal v-else :v="bulkOf(g)" /><span v-if="homeOf(g)"> · {{ homeOf(g).tab }} tab</span></q-item-label>
          </q-item-section>
          <q-item-section v-if="investable(g)" side @click.stop><span class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': g.invested }" @click="toggleInvest(g)"><q-icon name="diamond" size="22px" :color="g.invested && investedCount() > INVEST_LIMIT ? 'warning' : undefined" /><q-tooltip>{{ g.invested ? `Invested (${investedCount()}/${INVEST_LIMIT}): tap to uninvest` : `Tap to invest (${investedCount()}/${INVEST_LIMIT} invested)` }}</q-tooltip></span></q-item-section>
        </q-item>
        <q-item v-if="!gr.items.length"><q-item-section class="text-grey-6">Nothing here.</q-item-section></q-item>
      </q-list>
    </q-expansion-item>
  </div>
</template>
