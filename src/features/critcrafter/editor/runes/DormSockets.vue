<script setup>
// #704: numbered sockets with a shelf of dormant runes under them. Drag a dormant rune onto a socket to
// swap the two, or click it to pick it up and then click a socket (keyboard: Enter, then Enter on a slot; Escape puts it down). With one
// socket there is nothing to aim at, so a click swaps at once.
import { ref, computed, nextTick, watch } from 'vue'
import { slotCount, propStatus, builtInProps, offersPropSlot, statusNote } from './runeRules.js'
import { rs, swapProps } from './runes.js'
import RuneMenu from './RuneMenu.vue'
import RuneTile from './RuneTile.vue'
import HitButton from '../a11y/HitButton.vue'
const props = defineProps({ it: { type: Object, required: true } })
const n = computed(() => slotCount(props.it))
const ps = computed(() => propStatus(props.it))
const sockets = computed(() => Array.from({ length: n.value }, (_, i) => ps.value[i] || null))
// #896: the property runes the item comes with, shown beside the slots but not swappable: they are part of it. A specific
// magic item can't take property runes (GM Core p. 225), so none of its empty slots is offered beside them.
const own = computed(() => builtInProps(props.it))
const slotsShown = computed(() => sockets.value.some(Boolean) || offersPropSlot(props.it))
const shelf = computed(() => ps.value.slice(n.value))
const held = ref(null) // index of the picked-up or dragged dormant rune
const over = ref(null)
watch(ps, () => { held.value = null; over.value = null })
const add = () => { rs.pick = { uid: props.it.uid, slot: 'props', idx: null } }
const slots = ref([]); const shelfEl = ref(null)
function take(x, e) {
  if (n.value === 1) { swapProps(props.it, x.i, 0); return }
  held.value = held.value === x.i ? null : x.i
  // Picked up from the keyboard: go on to the slots, which come before the shelf.
  if (held.value != null && e.detail === 0) nextTick(() => slots.value[0]?.querySelector('[role="button"]')?.focus())
}
function place(i, e) {
  if (held.value == null || !sockets.value[i]) return
  const from = held.value
  swapProps(props.it, from, i)
  if (e.type === 'keydown') toShelf(from) // the rune that came out; the slot itself is no button now
}
const toShelf = (i) => nextTick(() => shelfEl.value?.querySelectorAll('.ep-hit')[i - n.value]?.focus())
function start(e, x) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.name); held.value = x.i }
function esc(e) {
  if (held.value == null) return
  e.stopPropagation()
  toShelf(held.value)
  held.value = null
}
</script>
<template>
  <div @keydown.esc="esc">
    <div v-if="own.length" class="row q-col-gutter-sm q-mb-sm">
      <div v-for="x in own" :key="'own-' + x.name" class="col-4">
        <RuneTile still :title="x.name" :sub="x.def?.fx ? `Built in · ${x.def.fx}` : 'Built in'" />
      </div>
    </div>
    <div v-if="slotsShown" class="row q-col-gutter-sm">
      <div v-for="(x, i) in sockets" :key="i" ref="slots" class="col-4">
        <div
          v-if="x" class="dm-sock" :class="{ 'dm-sock--aim': held != null, 'dm-sock--over': over === i }" :tabindex="held != null ? 0 : -1"
          :role="held != null ? 'button' : undefined" :aria-label="held != null ? `Put ${ps[held]?.name} here instead of ${x.name}` : undefined"
          @click="place(i, $event)" @keydown.enter.prevent="place(i, $event)" @keydown.space.prevent="place(i, $event)" @dragover.prevent="over = i" @dragleave="over = null" @drop.prevent="place(i, $event)"
        >
          <div class="row items-center no-wrap"><span class="dm-num">{{ i + 1 }}</span><span class="col ellipsis text-weight-medium" :class="{ 'ep-struck': x.status === 'outranked' }">{{ x.name }}</span><RuneMenu v-if="held == null" :it="it" :x="x" /></div>
          <div class="text-caption ellipsis" :class="held != null ? 'text-light-blue-3' : 'text-grey-5'">{{ held != null ? `${ps[held]?.name} here instead` : x.def?.fx }}</div>
          <div v-if="x.status === 'outranked'" class="text-caption text-amber-4">{{ statusNote(x) }}</div>
        </div>
        <button v-else-if="offersPropSlot(it)" type="button" class="ep-plain dm-sock dm-sock--empty" @click="add"><span><span class="dm-num">{{ i + 1 }}</span>+ Property rune</span></button>
      </div>
    </div>
    <div v-if="shelf.length" ref="shelfEl" class="dm-shelf q-mt-md">
      <div class="row items-center q-mb-xs"><q-icon name="bedtime" size="16px" class="q-mr-xs" /><b>Dormant</b><span class="text-caption text-grey-5 q-ml-sm">{{ !n ? 'No slots: these do nothing until the item has a potency rune' : held != null ? 'Now choose the slot it goes in' : n === 1 ? 'Click or drag one into the slot to swap' : 'Drag one onto a slot to swap, or click it and then the slot' }}</span></div>
      <div class="row q-gutter-sm">
        <div
          v-for="x in shelf" :key="x.name + x.i" class="dm-rune ep-hitcard row items-center no-wrap" :class="{ 'dm-rune--held': held === x.i, 'cursor-pointer': n }" :draggable="n > 0"
          @click="n && take(x, $event)" @dragstart="start($event, x)" @dragend="held = null; over = null"
        >
          <q-icon v-if="n" name="drag_indicator" size="18px" class="text-grey-6" /><HitButton v-if="n" class="ep-struck q-mx-xs" :aria-pressed="n > 1 ? held === x.i : undefined" :aria-label="n > 1 ? `${x.name}, dormant: pick it up` : `${x.name}, dormant: swap it in`">{{ x.name }}</HitButton><span v-else class="ep-struck q-mx-xs">{{ x.name }}</span><q-tooltip :delay="500">{{ x.def?.fx }}</q-tooltip><RuneMenu :it="it" :x="x" />
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.dm-sock { width: 100%; border-radius: 8px; padding: 8px 10px; min-height: 64px; border: 1px solid rgba(149,117,205,.55); background: rgba(126,87,194,.14); }
.dm-sock--empty { border-style: dashed; border-color: rgba(255,255,255,.2); background: none; color: #9e9e9e; display: flex; align-items: center; }
.dm-sock--aim { cursor: pointer; border-color: #4fc3f7; box-shadow: 0 0 0 1px #4fc3f7 inset; }
.dm-sock--over, .dm-sock--aim:hover, .dm-sock--aim:focus-visible { background: rgba(79,195,247,.22); }
.dm-num { display: inline-flex; width: 18px; height: 18px; margin-right: 8px; align-items: center; justify-content: center; border-radius: 50%; background: rgba(255,255,255,.14); font-size: 11px; flex: none; }
.dm-shelf { border-radius: 8px; padding: 10px 12px 12px; background: rgba(0,0,0,.28); box-shadow: 0 1px 4px rgba(0,0,0,.5) inset; }
.dm-rune { border: 1px dotted rgba(255,255,255,.35); border-radius: 8px; padding: 2px 4px; color: #bdbdbd; outline: none; }
.dm-rune:hover { border-color: #4fc3f7; }
.dm-rune--held { border: 1px solid #4fc3f7; color: #fff; }
</style>
