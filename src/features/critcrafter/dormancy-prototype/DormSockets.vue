<script setup>
// PROTOTYPE (#704) take A: numbered sockets with a shelf of dormant runes under them. Drag a dormant rune onto a socket to
// swap the two, or click it to pick it up and then click a socket (keyboard: Enter, Enter; Escape puts it down). With one
// socket there is nothing to aim at, so a click swaps at once.
// Both ways (owner): an active rune can also be dragged (or picked up) into the dormant box. Dropped on a dormant rune it
// swaps with that one, anywhere else in the box with the first; the rune that would take the slot is lit while dragging, so
// a slot is never left empty while a rune lies dormant.
import { ref, computed, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { slotCount, propStatus, statusNote } from '../runes-prototype/runeRules.js'
import { rs, swapProps } from '../runes-prototype/runes.js'
import RuneMenu from './RuneMenu.vue'
const props = defineProps({ it: { type: Object, required: true } })
const n = computed(() => slotCount(props.it, state))
const ps = computed(() => propStatus(props.it, state))
const sockets = computed(() => Array.from({ length: n.value }, (_, i) => ps.value[i] || null))
const shelf = computed(() => ps.value.slice(n.value))
const held = ref(null) // index of the picked-up or dragged rune: active (below n) or dormant
const over = ref(null) // the socket under a dragged dormant rune
const rising = ref(null) // the dormant rune that takes the slot if an active one is dropped now
const heldUp = computed(() => held.value != null && held.value < n.value) // holding an active rune
const heldDown = computed(() => held.value != null && held.value >= n.value) // holding a dormant rune
const drop = () => { held.value = null; over.value = null; rising.value = null }
watch(ps, drop)
const add = () => { rs.pick = { uid: props.it.uid, slot: 'props', idx: null } }
function take(x) { if (heldUp.value) swapProps(props.it, x.i, held.value); else if (n.value === 1) swapProps(props.it, x.i, 0); else held.value = held.value === x.i ? null : x.i }
function place(i) {
  if (heldDown.value) swapProps(props.it, held.value, i)
  else if (shelf.value.length) held.value = held.value === i ? null : i
}
// Over the box: the dormant rune under the pointer, or the first one.
function overBox(e) { if (!heldUp.value) return; e.preventDefault(); const el = e.target.closest?.('[data-rune]'); rising.value = el ? +el.dataset.rune : shelf.value[0].i }
function dropBox() { if (heldUp.value && rising.value != null) swapProps(props.it, rising.value, held.value) }
function leaveBox(e) { if (!e.currentTarget.contains(e.relatedTarget)) rising.value = null }
function start(e, x) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.name); setTimeout(() => { held.value = x.i }) }
function esc(e) { if (held.value != null) { e.stopPropagation(); drop() } }
</script>
<template>
  <div @keydown.esc="esc">
    <div class="row q-col-gutter-sm">
      <div v-for="(x, i) in sockets" :key="i" class="col-4">
        <div
          v-if="x" class="dm-sock" :class="{ 'dm-sock--aim': heldDown, 'dm-sock--over': over === i, 'dm-sock--held': held === i, 'cursor-pointer': shelf.length }" :tabindex="shelf.length ? 0 : -1"
          :draggable="shelf.length > 0" :role="shelf.length ? 'button' : undefined" :aria-label="heldDown ? `Put ${ps[held]?.name} here instead of ${x.name}` : undefined"
          @click="place(i)" @keyup.enter.self="place(i)" @dragstart="start($event, x)" @dragend="drop" @dragover="heldDown && ($event.preventDefault(), over = i)" @dragleave="over = null" @drop.prevent="heldDown && place(i)"
        >
          <div class="row items-center no-wrap"><span class="dm-num">{{ i + 1 }}</span><span class="col ellipsis text-weight-medium" :class="{ 'ep-struck': x.status === 'outranked' }">{{ x.name }}</span><RuneMenu :it="it" :x="x" :class="{ invisible: held != null }" /></div>
          <div class="text-caption ellipsis" :class="heldDown ? 'text-light-blue-3' : 'text-grey-5'">{{ heldDown ? `${ps[held]?.name} here instead` : x.def?.fx }}</div>
          <div v-if="x.status === 'outranked'" class="text-caption text-amber-4">{{ statusNote(x) }}</div>
        </div>
        <div v-else class="dm-sock dm-sock--empty cursor-pointer" tabindex="0" role="button" @click="add" @keyup.enter="add"><div><span class="dm-num">{{ i + 1 }}</span>+ Property rune</div></div>
      </div>
    </div>
    <div v-if="shelf.length" class="dm-shelf q-mt-md" :class="{ 'dm-shelf--aim': heldUp }" @dragover="overBox" @dragleave="leaveBox" @drop.prevent="dropBox">
      <div class="row items-center q-mb-xs"><q-icon name="bedtime" size="16px" class="q-mr-xs" /><b>Dormant</b><span class="text-caption text-grey-5 q-ml-sm">{{ !n ? 'No slots: these do nothing until the item has a potency rune' : heldUp ? (rising != null ? `${ps[rising]?.name} takes the slot` : 'Choose the rune that takes its slot') : heldDown ? 'Now choose the slot it goes in' : 'Drag runes between here and the slots to swap them' }}</span></div>
      <div class="row q-gutter-sm">
        <div
          v-for="x in shelf" :key="x.name + x.i" class="dm-rune row items-center no-wrap" :data-rune="x.i" :class="{ 'dm-rune--held': held === x.i, 'dm-rune--rising': rising === x.i, 'cursor-pointer': n }" :draggable="n > 0" :tabindex="n ? 0 : -1" :role="n ? 'button' : undefined"
          @click="n && take(x)" @keyup.enter.self="n && take(x)" @dragstart="start($event, x)" @dragend="drop"
        >
          <q-icon v-if="n" name="drag_indicator" size="18px" class="text-grey-6" /><span class="ep-struck q-mx-xs">{{ x.name }}</span><q-tooltip :delay="500">{{ x.def?.fx }}</q-tooltip><RuneMenu :it="it" :x="x" />
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.dm-sock { border-radius: 8px; padding: 8px 10px; min-height: 64px; border: 1px solid rgba(149,117,205,.55); background: rgba(126,87,194,.14); }
.dm-sock--empty { border-style: dashed; border-color: rgba(255,255,255,.2); background: none; color: #9e9e9e; display: flex; align-items: center; }
.dm-sock--aim { cursor: pointer; border-color: #4fc3f7; box-shadow: 0 0 0 1px #4fc3f7 inset; }
.dm-sock--over, .dm-sock--aim:hover, .dm-sock--aim:focus-visible { background: rgba(79,195,247,.22); outline: none; }
.dm-num { display: inline-flex; width: 18px; height: 18px; margin-right: 8px; align-items: center; justify-content: center; border-radius: 50%; background: rgba(255,255,255,.14); font-size: 11px; flex: none; }
.dm-shelf { border-radius: 8px; padding: 10px 12px 12px; background: rgba(0,0,0,.28); box-shadow: 0 1px 4px rgba(0,0,0,.5) inset; }
.dm-rune { border: 1px dotted rgba(255,255,255,.35); border-radius: 8px; padding: 2px 4px; color: #bdbdbd; outline: none; }
.dm-rune:hover, .dm-rune:focus-visible { border-color: #4fc3f7; }
.dm-shelf--aim { box-shadow: 0 0 0 1px #4fc3f7 inset; }
.dm-sock--held { border-color: #4fc3f7; opacity: .6; }
.dm-rune--rising { border: 1px solid #4fc3f7; color: #fff; background: rgba(79,195,247,.22); }
.dm-rune--held { border: 1px solid #4fc3f7; color: #fff; }
</style>
