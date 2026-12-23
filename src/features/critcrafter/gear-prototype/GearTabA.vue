<script setup>
// PROTOTYPE (#668), take A "Where it is": the inventory grouped the way you carry it. Worn and held first, then loose
// carried items, then one collapsible section per container (with its load), then Not carried. A row shows the name with
// its runes, quantity, Bulk and the state toggles; clicking it opens the item's details (runes, move, sell, delete).
// "Add item" opens the catalogue picker; a container's + adds straight into it.
import { computed } from 'vue'
import { state, handsInUse, MAX_HANDS } from '../editor-prototype/store.js'
import BulkVal from './BulkVal.vue'
import { gs, cat, fullName, containers, contents, stash, bulkOf, containerLoad } from './gear.js'
import GearSummary from './GearSummary.vue'
import EquipControls from './EquipControls.vue'
const inUse = (g) => g.on || g.worn || g.invested
const looseAll = computed(() => state.gear.filter((g) => !g.in))
const using = computed(() => looseAll.value.filter(inUse))
const carried = computed(() => looseAll.value.filter((g) => !inUse(g) && !cat(g).container))
const groups = computed(() => [
  { key: 'use', label: 'Worn and held', items: using.value, hands: true },
  { key: 'loose', label: 'Carried', items: carried.value },
  ...containers().filter((c) => c.in !== 'stash').map((c) => ({ key: c.uid, label: c.name, box: c, items: contents(c) })),
  { key: 'stash', label: 'Not carried', items: stash().filter((g) => !cat(g).container || true), stash: true },
])
</script>
<template>
  <div>
    <div class="cc-card q-mb-sm"><GearSummary /></div>
    <div class="row items-center q-mb-sm"><q-btn unelevated no-caps color="primary" icon="add" label="Add item" @click="gs.picker = { mode: 'buy' }" /><q-space /><span class="text-caption text-grey-6">Click an item for runes, moving, selling and deleting.</span></div>
    <q-expansion-item v-for="gr in groups" :key="gr.key" :default-opened="!gr.stash" dense dark class="cc-card q-mb-sm" header-class="q-px-sm">
      <template #header>
        <q-item-section><div class="row items-center no-wrap"><q-icon v-if="gr.box" name="backpack" class="q-mr-xs text-grey-5" /><q-icon v-if="gr.stash" name="warehouse" class="q-mr-xs text-grey-5" /><b>{{ gr.label }}</b>
          <span class="text-caption text-grey-5 q-ml-sm"><template v-if="gr.box"><BulkVal :v="containerLoad(gr.box)" :max="cat(gr.box).container.cap" />{{ cat(gr.box).container.extradimensional ? ' · doesn\'t count' : gr.box.worn && cat(gr.box).container.wornIgnores ? ' · worn, first 2 free' : '' }}</template><template v-else-if="gr.hands"><span :class="handsInUse() >= MAX_HANDS ? 'text-white' : ''">Hands {{ handsInUse() }}/{{ MAX_HANDS }}</span> · {{ gr.items.length }} items</template><template v-else>{{ gr.stash ? "doesn't count toward Bulk" : gr.items.length + ' items' }}</template></span></div></q-item-section>
        <q-item-section v-if="gr.box" side @click.stop><EquipControls :it="gr.box" size="20px" /></q-item-section>
        <q-item-section v-if="gr.box || gr.stash" side @click.stop><q-btn dense flat round size="sm" icon="add" @click="gs.picker = { mode: 'buy', into: gr.box ? gr.box.uid : 'stash' }"><q-tooltip>Add an item {{ gr.box ? 'to ' + gr.box.name : 'to Not carried' }}</q-tooltip></q-btn></q-item-section>
        <q-item-section v-if="gr.box" side @click.stop><q-btn dense flat round size="sm" icon="more_horiz" @click="gs.detail = gr.box.uid"><q-tooltip>{{ gr.box.name }} details</q-tooltip></q-btn></q-item-section>
      </template>
      <q-list dense separator>
        <q-item v-for="g in gr.items" :key="g.uid" clickable class="q-px-sm" @click="gs.detail = g.uid">
          <q-item-section>
            <q-item-label :class="g.unsupported ? 'text-warning' : ''"><q-icon v-if="g.unsupported" name="extension" class="q-mr-xs"><q-tooltip>Unsupported entry, kept as imported</q-tooltip></q-icon>{{ fullName(g) }}<span v-if="g.qty > 1" class="text-grey-5"> × {{ g.qty }}</span></q-item-label>
            <q-item-label caption class="text-grey-5"><BulkVal v-if="cat(g).container" :v="containerLoad(g)" :max="cat(g).container.cap" /><BulkVal v-else :v="bulkOf(g)" /></q-item-label>
          </q-item-section>
          <q-item-section side><EquipControls :it="g" size="22px" /></q-item-section>
        </q-item>
        <q-item v-if="!gr.items.length"><q-item-section class="text-grey-6">Nothing here.</q-item-section></q-item>
      </q-list>
    </q-expansion-item>
  </div>
</template>
