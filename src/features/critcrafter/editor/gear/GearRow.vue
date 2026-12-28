<script setup>
// (#668): one row of the Gear tab. A container is an expansion row whose body lists its contents (recursively)
// and is a drop target; clicking it opens and closes it. Anything else is a plain row: clicking it jumps to the item's tab
// or opens its details. #673 (owner): with No bulk tracking on, rows drop their Bulk subtitle; a worn container doesn't say
// "worn" (it is already under Worn and held).
import { ref } from 'vue'
import BulkVal from './BulkVal.vue'
import RowMenu from './RowMenu.vue'
import GearMarks from './GearMarks.vue'
import HitButton from '../a11y/HitButton.vue'
import { gs, cat, fullName, contents, bulkOf, containerLoad, containerIgnores, goTo, dropInto, apexNote } from './gear.js'
import { state } from '../store/index.js'
defineProps({ it: { type: Object, required: true } })
const dragStart = (g, ev) => { ev.stopPropagation(); gs.drag = g.uid }
const expanded = ref(true)
const dragEnd = () => { gs.drag = null; gs.over = null }
// A container with no capacity in the data (Chair Storage, #907) can be over none.
const overCapacity = (it) => {
  const cap = cat(it).container.cap ?? null
  return cap !== null && containerLoad(it) > cap
}
import { ro } from '../viewerLink/view.js' // #709
</script>
<template>
  <q-expansion-item v-if="cat(it).container" v-model="expanded" dense dark hide-expand-icon header-class="q-pl-md q-pr-sm ep-hoverrow ep-hitcard" :class="{ 'ep-drop': gs.over === it.uid }" :style="gs.drag === it.uid ? 'opacity:.4' : ''"
    :draggable="!ro" @dragstart="dragStart(it, $event)" @dragend="dragEnd"
    @dragover.prevent.stop="gs.drag && gs.drag !== it.uid && (gs.over = it.uid)" @drop.prevent.stop="dropInto(it.uid)">
    <template #header>
      <q-item-section>
        <q-item-label><HitButton :aria-expanded="expanded">{{ fullName(it) }}</HitButton><GearMarks :it="it" /></q-item-label>
        <q-item-label v-if="!state.variants.noBulk" caption :class="overCapacity(it) ? 'text-warning' : 'text-grey-5'"><BulkVal :v="containerLoad(it)" :max="cat(it).container.cap" /><template v-if="overCapacity(it)"> · over capacity</template>{{ cat(it).container.extradimensional ? ' · contents don\'t count' : containerIgnores(it) ? ` · first ${containerIgnores(it)} free` : '' }}</q-item-label>
      </q-item-section>
      <q-item-section side><RowMenu :it="it" /></q-item-section>
      <q-item-section side class="q-pl-none"><q-icon name="keyboard_arrow_down" size="24px" :style="{ transform: expanded ? 'rotate(180deg)' : '', transition: 'transform .3s' }" /></q-item-section>
    </template>
    <q-list role="group" dense separator class="q-pl-md">
      <GearRow v-for="g in contents(it)" :key="g.uid" :it="g" />
      <q-item v-if="!contents(it).length" role="note"><q-item-section class="text-grey-6">{{ ro ? 'Empty.' : 'Empty. Drag items here.' }}</q-item-section></q-item>
    </q-list>
  </q-expansion-item>
  <q-item v-else clickable role="group" tabindex="-1" class="q-pl-sm q-pr-xs ep-hoverrow ep-hitcard" :style="gs.drag === it.uid ? 'opacity:.4' : ''" :draggable="!ro" @dragstart="dragStart(it, $event)" @dragend="dragEnd" @click="goTo(it)">
    <q-item-section>
      <q-item-label :class="it.unsupported ? 'text-info' : ''"><q-icon v-if="it.unsupported" name="extension" class="q-mr-xs"><q-tooltip>Unsupported entry, kept as imported</q-tooltip></q-icon><q-icon v-else-if="it.unresolved" name="warning" color="warning" class="q-mr-xs"><q-tooltip>Not in the rules data any more</q-tooltip></q-icon><HitButton>{{ fullName(it) }}<span v-if="it.qty > 1" class="text-grey-5"> × {{ it.qty }}</span></HitButton><GearMarks :it="it" /></q-item-label>
      <q-item-label v-if="it.unresolved" caption class="text-warning">Not in the rules data any more</q-item-label>
      <q-item-label v-else-if="!state.variants.noBulk" caption class="text-grey-5"><BulkVal :v="bulkOf(it)" /></q-item-label>
      <q-item-label v-if="apexNote(it)" caption class="text-grey-5">{{ apexNote(it) }}</q-item-label>
    </q-item-section>
        <q-item-section side class="q-pl-none"><RowMenu :it="it" /></q-item-section>
  </q-item>
</template>
