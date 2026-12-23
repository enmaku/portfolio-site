<script setup>
// PROTOTYPE (#668): one row of the Gear tab. A container is an expansion row whose body lists its contents (recursively)
// and is a drop target; anything else is a plain row. Clicking the name jumps to the item's tab or opens its details.
import BulkVal from './BulkVal.vue'
import { gs, cat, fullName, contents, bulkOf, containerLoad, homeOf, goTo, investable, toggleInvest, investedCount, INVEST_LIMIT, dropInto } from './gear.js'
defineProps({ it: { type: Object, required: true } })
const dragStart = (g, ev) => { ev.stopPropagation(); gs.drag = g.uid }
const dragEnd = () => { gs.drag = null; gs.over = null }
</script>
<template>
  <q-expansion-item v-if="cat(it).container" dense dark expand-separate default-opened switch-toggle-side header-class="q-pl-xs q-pr-sm" :class="{ 'ep-drop': gs.over === it.uid }" :style="gs.drag === it.uid ? 'opacity:.4' : ''"
    draggable="true" @dragstart="dragStart(it, $event)" @dragend="dragEnd"
    @dragover.prevent.stop="gs.drag && gs.drag !== it.uid && (gs.over = it.uid)" @drop.prevent.stop="dropInto(it.uid)">
    <template #header>
      <q-item-section class="cursor-pointer" @click.stop="goTo(it)">
        <q-item-label>{{ fullName(it) }}</q-item-label>
        <q-item-label caption class="text-grey-5"><BulkVal :v="containerLoad(it)" :max="cat(it).container.cap" />{{ cat(it).container.extradimensional ? ' · contents don\'t count' : it.worn && cat(it).container.wornIgnores ? ` · worn, first ${cat(it).container.wornIgnores} free` : '' }}<span v-if="homeOf(it)"> · {{ homeOf(it).tab }} tab</span></q-item-label>
      </q-item-section>
      <q-item-section side @click.stop><q-btn dense flat round size="sm" icon="add" @click="gs.picker = { mode: 'buy', into: it.uid }"><q-tooltip>Add an item to {{ it.name }}</q-tooltip></q-btn></q-item-section>
    </template>
    <q-list dense separator class="q-pl-lg">
      <GearRow v-for="g in contents(it)" :key="g.uid" :it="g" />
      <q-item v-if="!contents(it).length"><q-item-section class="text-grey-6">Empty. Drag items here.</q-item-section></q-item>
    </q-list>
  </q-expansion-item>
  <q-item v-else clickable class="q-px-sm" :style="gs.drag === it.uid ? 'opacity:.4' : ''" draggable="true" @dragstart="dragStart(it, $event)" @dragend="dragEnd" @click="goTo(it)">
    <q-item-section>
      <q-item-label :class="it.unsupported ? 'text-warning' : ''"><q-icon v-if="it.unsupported" name="extension" class="q-mr-xs"><q-tooltip>Unsupported entry, kept as imported</q-tooltip></q-icon>{{ fullName(it) }}<span v-if="it.qty > 1" class="text-grey-5"> × {{ it.qty }}</span></q-item-label>
      <q-item-label caption class="text-grey-5"><BulkVal :v="bulkOf(it)" /><span v-if="homeOf(it)"> · {{ homeOf(it).tab }} tab</span></q-item-label>
    </q-item-section>
    <q-item-section v-if="investable(it)" side @click.stop><span class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.invested }" @click="toggleInvest(it)"><q-icon name="diamond" size="22px" :color="it.invested && investedCount() > INVEST_LIMIT ? 'warning' : undefined" /><q-tooltip>{{ it.invested ? `Invested (${investedCount()}/${INVEST_LIMIT}): tap to uninvest` : `Tap to invest (${investedCount()}/${INVEST_LIMIT} invested)` }}</q-tooltip></span></q-item-section>
  </q-item>
</template>
