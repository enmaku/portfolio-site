<script setup>
// PROTOTYPE (#673) take C: a work order. The item's runes as one ordered list: fundamentals as − / + steppers, property runes
// with drag handles above and below a slot line (above it active, below it dormant; reordering is free and immediate). Adding,
// upgrading, moving and removing runes are staged onto a work order with its total price and days, and happen together when
// you apply it (one undo entry), the way a smith's job would.
import { ref, computed } from 'vue'
import { state, shown } from '../editor-prototype/store.js'
import { RUNES, money } from '../gear-prototype/gearData.js'
import { fullName } from '../gear-prototype/gear.js'
import { kindOf, slotCount, propStatus, statusNote, FUND, isSpecific } from './runeRules.js'
import { rs, fundFx, etchCost, etch, removeRune, transfer, toStone, moveProp, targetsFor, fee, runeName, levelOf, HOW, HOW_TIP } from './runes.js'
import AbpBand from './AbpBand.vue'
const props = defineProps({ it: { type: Object, required: true } })
const k = computed(() => kindOf(props.it))
const n = computed(() => slotCount(props.it, state))
const ps = computed(() => propStatus(props.it, state))
const how = ref('buy')
const mine = computed(() => rs.order.filter((o) => o.uid === props.it.uid))
// Fundamental steppers stage a new tier (or none). The order keeps one entry per fundamental slot.
const staged = (slot) => mine.value.find((o) => o.slot === slot && o.op === 'tier')
const tierOf = (slot) => (staged(slot) ? staged(slot).value : props.it.runes[slot] || 0)
function step(slot, d) {
  const max = RUNES[k.value][slot].length - 1
  const v = Math.max(0, Math.min(max, tierOf(slot) + d))
  rs.order = rs.order.filter((o) => !(o.uid === props.it.uid && o.slot === slot && o.op === 'tier'))
  if (v === (props.it.runes[slot] || 0)) return
  const c = v ? etchCost(props.it, slot, v) : { cp: 0 }
  rs.order.push({ op: 'tier', uid: props.it.uid, slot, value: v, how: how.value, cost: v ? (how.value === 'free' ? 0 : c.cp) : 0,
    label: v ? `${c.upgrade ? 'Upgrade to' : 'Etch'} ${runeName(k.value, slot, v)}` : `Remove ${runeName(k.value, slot, props.it.runes[slot])}` })
}
const pendingRemove = (i) => mine.value.some((o) => o.op === 'remove' && o.idx === i)
function stageRemove(i) { rs.order.push({ op: 'remove', uid: props.it.uid, slot: 'props', idx: i, cost: 0, label: `Remove ${props.it.runes.props[i]}` }) }
function stageMove(i, g) {
  const v = props.it.runes.props[i]
  if (g === 'stone') rs.order.push({ op: 'stone', uid: props.it.uid, slot: 'props', idx: i, cost: 300 + fee(k.value, 'props', v), days: 1, label: `Move ${v} into a runestone` })
  else rs.order.push({ op: 'move', uid: props.it.uid, slot: 'props', idx: i, to: g.uid, cost: fee(k.value, 'props', v), days: 1, label: `Move ${v} to ${shown(g)}` })
}
const add = () => { rs.pick = { uid: props.it.uid, slot: 'props', idx: null, stage: true, how: how.value } }
const total = computed(() => mine.value.reduce((t, o) => t + (o.cost || 0), 0))
const days = computed(() => mine.value.reduce((t, o) => t + (o.op === 'move' || o.op === 'stone' ? 1 : o.op === 'etch' || (o.op === 'tier' && o.value) ? (o.how === 'craft' ? 4 : 0) : 0), 0))
// Apply: removals and moves of property runes run from the highest index down so earlier indexes stay valid.
function apply() {
  const list = [...mine.value].sort((a, b) => (b.idx ?? -1) - (a.idx ?? -1))
  for (const o of list) {
    if (o.op === 'tier') { if (o.value) etch(props.it, o.slot, o.value, o.how); else removeRune(props.it, o.slot) }
    else if (o.op === 'etch') etch(props.it, 'props', o.value, o.how, null)
    else if (o.op === 'remove') removeRune(props.it, 'props', o.idx)
    else if (o.op === 'move') transfer(props.it, 'props', o.idx, state.gear.find((g) => g.uid === o.to))
    else if (o.op === 'stone') toStone(props.it, 'props', o.idx)
  }
  // The steps above each made an undo entry; fold them into one, named after the work order.
  const n = list.length; if (n > 1) { state.history.splice(state.history.length - n + 1, n - 1); state.history[state.history.length - 1].label = `Rune work on ${shown(props.it)} (${n} changes)` }
  rs.order = rs.order.filter((o) => o.uid !== props.it.uid)
}
const discard = () => { rs.order = rs.order.filter((o) => o.uid !== props.it.uid) }
// Drag to reorder property runes (immediate: which runes are active is not a job for the smith).
const drag = ref(null)
function drop(i) { if (drag.value != null) moveProp(props.it, drag.value, i); drag.value = null }
</script>
<template>
  <div class="row no-wrap q-col-gutter-md">
    <div class="col">
      <div class="cc-label">{{ k === 'shield' ? 'Reinforcing rune' : 'Fundamental runes' }}</div>
      <AbpBand v-if="state.abp && k !== 'shield'" :it="it" />
      <q-list v-else dense>
        <q-item v-for="[slot, label] in FUND[k]" :key="slot" class="q-px-none">
          <q-item-section><q-item-label>{{ tierOf(slot) ? runeName(k, slot, tierOf(slot)) : 'No ' + label.toLowerCase() + ' rune' }}<q-badge v-if="staged(slot)" color="amber-8" text-color="black" label="on the order" class="q-ml-xs" /></q-item-label><q-item-label caption>{{ fundFx(k, slot, tierOf(slot)) }}</q-item-label><q-item-label v-if="staged(slot) && levelOf(k, slot, tierOf(slot)) > state.level" caption class="text-amber-4"><q-icon name="warning" /> Rune {{ levelOf(k, slot, tierOf(slot)) }}, above your level: allowed, and listed under Needs attention</q-item-label></q-item-section>
          <q-item-section side><div class="row no-wrap items-center"><q-btn flat round dense icon="remove" :disable="!tierOf(slot)" :aria-label="'Lower ' + label" @click="step(slot, -1)" /><q-btn flat round dense icon="add" :disable="tierOf(slot) >= RUNES[k][slot].length - 1" :aria-label="'Raise ' + label" @click="step(slot, 1)" /></div></q-item-section>
        </q-item>
      </q-list>
      <template v-if="k !== 'shield'">
        <div class="cc-label q-mt-md">Property runes</div>
        <q-banner v-if="isSpecific(it)" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="warning" /></template>{{ it.name }} is a specific magic item: it can't take property runes (GM Core p. 225).</q-banner>
        <div class="text-caption text-grey-5 q-mb-xs">Drag to choose which are active: the ones above the line fill the slots.</div>
        <template v-for="(x, i) in ps" :key="x.name + i">
          <div v-if="i === n" class="rn-line row items-center no-wrap"><span class="q-px-sm">{{ n }} slot{{ n === 1 ? '' : 's' }} · dormant below</span></div>
          <div class="rn-prow row items-center no-wrap" :class="{ 'rn-prow--off': x.status !== 'active', 'rn-prow--gone': pendingRemove(i) }" draggable="true" @dragstart="drag = i" @dragover.prevent @drop="drop(i)">
            <q-icon name="drag_indicator" class="text-grey-6 q-mr-xs" style="cursor:grab" />
            <div class="col"><span :class="{ 'ep-struck': x.status !== 'active' || pendingRemove(i) }">{{ x.name }}</span><div class="text-caption text-grey-6">{{ pendingRemove(i) ? 'On the order: remove' : statusNote(x) || x.def?.fx }}</div></div>
            <q-btn flat round dense size="sm" icon="more_horiz" :aria-label="x.name + ' menu'"><q-menu><q-list dense style="min-width:220px">
              <q-item v-for="g in targetsFor(it)" :key="g.uid" v-close-popup clickable @click="stageMove(i, g)"><q-item-section avatar><q-icon name="swap_horiz" /></q-item-section><q-item-section>Move to {{ fullName(g) }}</q-item-section></q-item>
              <q-item v-close-popup clickable @click="stageMove(i, 'stone')"><q-item-section avatar><span class="ep-rune" aria-hidden="true">ᚱ</span></q-item-section><q-item-section>Move into a runestone</q-item-section></q-item>
              <q-separator /><q-item v-close-popup clickable @click="stageRemove(i)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section class="text-negative">Remove</q-item-section></q-item>
            </q-list></q-menu></q-btn>
          </div>
        </template>
        <div v-if="ps.length <= n" class="rn-line row items-center no-wrap"><span class="q-px-sm">{{ n }} slot{{ n === 1 ? '' : 's' }}{{ ps.length < n ? ` · ${n - ps.length} free` : '' }}</span></div>
        <div v-for="o in mine.filter((o) => o.op === 'etch')" :key="o.label" class="rn-prow row items-center no-wrap text-amber-4"><q-icon name="add" class="q-mr-xs" /><div class="col">{{ o.value }}<div class="text-caption">On the order</div></div></div>
        <q-btn flat dense no-caps color="primary" icon="add" label="Add a property rune" class="q-mt-xs" @click="add" />
      </template>
    </div>
    <div style="width:250px">
      <div class="rn-order q-pa-sm">
        <div class="cc-label row items-center"><q-icon name="receipt_long" class="q-mr-xs" />Work order</div>
        <div class="row items-center q-gutter-xs q-mb-xs"><q-btn-toggle v-model="how" no-caps unelevated dense toggle-color="primary" color="grey-9" :options="HOW" /></div>
        <div class="text-caption text-grey-6 q-mb-sm">New runes: {{ HOW_TIP[how] }}</div>
        <div v-if="!mine.length" class="text-caption text-grey-6">Nothing yet. Steppers, "Add a property rune" and the rune menus put work here.</div>
        <div v-for="(o, i) in mine" :key="i" class="row items-center no-wrap text-body2 q-py-xs">
          <div class="col">{{ o.label }}<div class="text-caption text-grey-6">{{ o.op === 'move' || o.op === 'stone' ? 'transfer, 1 day' : o.how ? o.how : '' }}</div></div>
          <span class="q-ml-xs">{{ o.cost ? money(o.cost) : '—' }}</span>
          <q-btn flat round dense size="sm" icon="close" :aria-label="'Take ' + o.label + ' off the order'" @click="rs.order.splice(rs.order.indexOf(o), 1)" />
        </div>
        <q-separator class="q-my-xs" />
        <div class="row text-weight-bold"><span class="col">Total</span>{{ money(total) }}</div>
        <div class="text-caption text-grey-5">{{ days ? `About ${days} day${days === 1 ? '' : 's'} of work` : 'No downtime' }}</div>
        <div class="row q-gutter-sm q-mt-sm"><q-btn flat no-caps label="Discard" :disable="!mine.length" @click="discard" /><q-space /><q-btn unelevated no-caps color="primary" label="Apply" :disable="!mine.length" @click="apply" /></div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.rn-prow { padding: 4px 6px; border-radius: 6px; border: 1px solid rgba(255,255,255,.08); margin-bottom: 4px; background: rgba(126,87,194,.12); }
.rn-prow--off { background: transparent; opacity: .7; }
.rn-prow--gone { opacity: .45; }
.rn-line { border-top: 2px dashed rgba(255,193,7,.7); color: #ffc107; font-size: 12px; margin: 6px 0; }
.rn-line span { margin-top: -10px; background: var(--rn-bg, #1d1d1d); }
.rn-order { border: 1px solid rgba(255,255,255,.14); border-radius: 8px; position: sticky; top: 0; }
</style>
