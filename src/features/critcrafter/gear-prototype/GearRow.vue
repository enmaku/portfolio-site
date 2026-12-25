<script setup>
// PROTOTYPE (#668): one row of the Gear tab. A container is an expansion row whose body lists its contents (recursively)
// and is a drop target; clicking it opens and closes it. Anything else is a plain row: clicking it jumps to the item's tab
// or opens its details. #673 (owner): with No bulk tracking on, rows drop their Bulk subtitle; a worn container doesn't say
// "worn" (it is already under Worn and held).
import { ref } from 'vue'
import BulkVal from './BulkVal.vue'
import RowMenu from './RowMenu.vue'
import { gs, cat, fullName, contents, bulkOf, containerLoad, goTo, investable, toggleInvest, investedCount, INVEST_LIMIT, dropInto, isCaster, itemMagic, noSourceWhy } from './gear.js'
import { state } from '../editor-prototype/store.js'
const openSpells = () => { state.refTabReq = 'Spells' }
defineProps({ it: { type: Object, required: true } })
const dragStart = (g, ev) => { ev.stopPropagation(); gs.drag = g.uid }
const expanded = ref(true)
const dragEnd = () => { gs.drag = null; gs.over = null }
import { ro } from '../view-prototype/view.js' // #709
</script>
<template>
  <q-expansion-item v-if="cat(it).container" v-model="expanded" dense dark hide-expand-icon header-class="q-pl-md q-pr-sm ep-hoverrow" :class="{ 'ep-drop': gs.over === it.uid }" :style="gs.drag === it.uid ? 'opacity:.4' : ''"
    :draggable="!ro" @dragstart="dragStart(it, $event)" @dragend="dragEnd"
    @dragover.prevent.stop="gs.drag && gs.drag !== it.uid && (gs.over = it.uid)" @drop.prevent.stop="dropInto(it.uid)">
    <template #header>
      <q-item-section>
        <q-item-label>{{ fullName(it) }}<span v-if="investable(it)" data-play class="ep-gem cursor-pointer q-ml-xs" :class="{ 'ep-gem--on': it.invested, 'ep-gem--over': it.invested && investedCount() > INVEST_LIMIT }" @click.stop="toggleInvest(it)"><q-icon name="diamond" size="15px" /><q-tooltip>{{ it.invested ? `Invested (${investedCount()}/${INVEST_LIMIT}): tap to uninvest` : `Tap to invest (${investedCount()}/${INVEST_LIMIT} invested)` }}</q-tooltip></span><span v-if="isCaster(it)" class="ep-bolt cursor-pointer q-ml-xs" :class="{ 'ep-bolt--on': !noSourceWhy(it) }" @click.stop="noSourceWhy(it) ? (!ro && state.options.attachSpells && (gs.attach = it.uid)) : openSpells()"><q-icon name="bolt" size="16px" /><q-tooltip>{{ noSourceWhy(it) ? `${noSourceWhy(it)}: not on the Spells tab.${state.options.attachSpells ? ' Click to edit its spells.' : ''}` : `Spellcasting source (${itemMagic(it).kind === 'wand' ? 'under Wands' : 'its own section'}). Click for the Spells tab.` }}</q-tooltip></span></q-item-label>
        <q-item-label v-if="!state.variants.noBulk" caption :class="containerLoad(it) > cat(it).container.cap ? 'text-warning' : 'text-grey-5'"><BulkVal :v="containerLoad(it)" :max="cat(it).container.cap" /><template v-if="containerLoad(it) > cat(it).container.cap"> · over capacity</template>{{ cat(it).container.extradimensional ? ' · contents don\'t count' : it.worn && cat(it).container.wornIgnores ? ` · first ${cat(it).container.wornIgnores} free` : '' }}</q-item-label>
      </q-item-section>
      <q-item-section side><RowMenu :it="it" /></q-item-section>
      <q-item-section side class="q-pl-none"><q-icon name="keyboard_arrow_down" size="24px" :style="{ transform: expanded ? 'rotate(180deg)' : '', transition: 'transform .3s' }" /></q-item-section>
    </template>
    <q-list dense separator class="q-pl-md">
      <GearRow v-for="g in contents(it)" :key="g.uid" :it="g" />
      <q-item v-if="!contents(it).length"><q-item-section class="text-grey-6">{{ ro ? 'Empty.' : 'Empty. Drag items here.' }}</q-item-section></q-item>
    </q-list>
  </q-expansion-item>
  <q-item v-else clickable class="q-pl-sm q-pr-xs ep-hoverrow" :style="gs.drag === it.uid ? 'opacity:.4' : ''" :draggable="!ro" @dragstart="dragStart(it, $event)" @dragend="dragEnd" @click="goTo(it)">
    <q-item-section>
      <q-item-label :class="it.unsupported ? 'text-info' : ''"><q-icon v-if="it.unsupported" name="extension" class="q-mr-xs"><q-tooltip>Unsupported entry, kept as imported</q-tooltip></q-icon>{{ fullName(it) }}<span v-if="it.qty > 1" class="text-grey-5"> × {{ it.qty }}</span><span v-if="investable(it)" data-play class="ep-gem cursor-pointer q-ml-xs" :class="{ 'ep-gem--on': it.invested, 'ep-gem--over': it.invested && investedCount() > INVEST_LIMIT }" @click.stop="toggleInvest(it)"><q-icon name="diamond" size="15px" /><q-tooltip>{{ it.invested ? `Invested (${investedCount()}/${INVEST_LIMIT}): tap to uninvest` : `Tap to invest (${investedCount()}/${INVEST_LIMIT} invested)` }}</q-tooltip></span><span v-if="isCaster(it)" class="ep-bolt cursor-pointer q-ml-xs" :class="{ 'ep-bolt--on': !noSourceWhy(it) }" @click.stop="noSourceWhy(it) ? (!ro && state.options.attachSpells && (gs.attach = it.uid)) : openSpells()"><q-icon name="bolt" size="16px" /><q-tooltip>{{ noSourceWhy(it) ? `${noSourceWhy(it)}: not on the Spells tab.${state.options.attachSpells ? ' Click to edit its spells.' : ''}` : `Spellcasting source (${itemMagic(it).kind === 'wand' ? 'under Wands' : 'its own section'}). Click for the Spells tab.` }}</q-tooltip></span></q-item-label>
      <q-item-label v-if="!state.variants.noBulk" caption class="text-grey-5"><BulkVal :v="bulkOf(it)" /></q-item-label>
    </q-item-section>
        <q-item-section side class="q-pl-none"><RowMenu :it="it" /></q-item-section>
  </q-item>
</template>
