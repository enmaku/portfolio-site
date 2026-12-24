<script setup>
// PROTOTYPE (#673) take A: a slot board. Fundamental runes as tiles in a row; property-rune slots as tiles (empty slots
// dashed, "+ add"); runes without a slot in a Dormant tray under them. Every filled tile has a menu: Upgrade, Move to another
// item (transfer or swap), Move into a runestone, Remove. A dormant rune's menu can make it active in place of an active one.
// Changes apply at once (one undo entry each), like the rest of the editor.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { kindOf, slotCount, propStatus, statusNote, isSpecific, FUND, shieldStats } from './runeRules.js'
import { rs, fundFx, hasUpgrade, removeRune, swapProps, runeName, slotsText } from './runes.js'
import RuneTile from './RuneTile.vue'
import AbpBand from './AbpBand.vue'
// #704 dormancy takes: A and B replace the property-rune area; C keeps it and asks in a dialog.
import { dorm, askFor } from '../dormancy-prototype/dorm.js'
import DormSockets from '../dormancy-prototype/DormSockets.vue'
import DormList from '../dormancy-prototype/DormList.vue'
const props = defineProps({ it: { type: Object, required: true } })
const k = computed(() => kindOf(props.it))
const n = computed(() => slotCount(props.it, state))
const ps = computed(() => propStatus(props.it, state))
const inSlots = computed(() => ps.value.filter((x) => x.status !== 'dormant'))
const dormant = computed(() => ps.value.filter((x) => x.status === 'dormant'))
const empty = computed(() => Math.max(0, n.value - inSlots.value.length))
const pick = (slot, idx = null) => { rs.pick = { uid: props.it.uid, slot, idx } }
const move = (slot, idx = null) => { rs.transfer = { uid: props.it.uid, slot, idx } }
const sh = computed(() => (k.value === 'shield' ? shieldStats(props.it) : null))
</script>
<template>
  <div>
    <div class="cc-label">{{ k === 'shield' ? 'Reinforcing rune' : 'Fundamental runes' }}</div>
    <AbpBand v-if="state.abp && k !== 'shield'" :it="it" />
    <div v-else class="row q-col-gutter-sm">
      <div v-for="[slot, label] in FUND[k]" :key="slot" class="col-6">
        <RuneTile v-if="it.runes[slot]" :title="runeName(k, slot, it.runes[slot])" :sub="fundFx(k, slot, it.runes[slot])" color="blue-grey" :aria-label="runeName(k, slot, it.runes[slot]) + ': rune menu'">
          <q-menu anchor="bottom left" self="top left"><q-list dense style="min-width:220px">
            <q-item v-if="hasUpgrade(k, slot, it.runes[slot])" v-close-popup clickable @click="pick(slot)"><q-item-section avatar><q-icon name="upgrade" /></q-item-section><q-item-section>Upgrade…</q-item-section></q-item>
            <q-item v-close-popup clickable @click="move(slot)"><q-item-section avatar><q-icon name="swap_horiz" /></q-item-section><q-item-section>Move to another item or a runestone…</q-item-section></q-item>
            <q-separator />
            <q-item v-close-popup clickable @click="removeRune(it, slot)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section class="text-negative">Remove</q-item-section></q-item>
          </q-list></q-menu>
        </RuneTile>
        <RuneTile v-else empty :title="'+ ' + label + ' rune'" :sub="slot === 'str' && !it.runes.pot ? 'Usually after a potency rune' : ''" @click="pick(slot)" @keyup.enter="pick(slot)" />
      </div>
    </div>
    <div v-if="sh" class="text-caption text-grey-5 q-mt-xs">Hardness {{ sh.hardness }} · HP {{ sh.maxHp }} · BT {{ sh.bt }}. Shields take only a reinforcing rune.</div>

    <template v-if="k !== 'shield'">
      <div class="cc-label q-mt-md row items-center">Property runes<span class="text-grey-6 text-weight-regular q-ml-xs">· {{ slotsText(it) }}</span></div>
      <q-banner v-if="isSpecific(it)" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="warning" /></template>{{ it.name }} is a specific magic item: it can't take property runes (GM Core p. 225).</q-banner>
      <DormSockets v-if="dorm.take === 'A' && (n || ps.length)" :it="it" />
      <DormList v-else-if="dorm.take === 'B' && (n || ps.length)" :it="it" />
      <div v-else class="row q-col-gutter-sm">
        <div v-for="x in inSlots" :key="x.name + x.i" class="col-4">
          <RuneTile :title="x.name" :sub="x.def?.fx || 'Not in the rules data'" :struck="x.status === 'outranked'" :note="statusNote(x)">
            <q-menu anchor="bottom left" self="top left"><q-list dense style="min-width:220px">
              <q-item v-if="hasUpgrade(k, 'props', x.name)" v-close-popup clickable @click="pick('props', x.i)"><q-item-section avatar><q-icon name="upgrade" /></q-item-section><q-item-section>Upgrade…</q-item-section></q-item>
              <q-item v-close-popup clickable @click="pick('props', x.i)"><q-item-section avatar><q-icon name="autorenew" /></q-item-section><q-item-section>Replace…</q-item-section></q-item>
              <q-item v-close-popup clickable @click="move('props', x.i)"><q-item-section avatar><q-icon name="swap_horiz" /></q-item-section><q-item-section>Move to another item or a runestone…</q-item-section></q-item>
              <q-separator />
              <q-item v-close-popup clickable @click="removeRune(it, 'props', x.i)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section class="text-negative">Remove</q-item-section></q-item>
            </q-list></q-menu>
          </RuneTile>
        </div>
        <div v-for="i in empty" :key="'e' + i" class="col-4"><RuneTile empty title="+ Property rune" @click="pick('props')" @keyup.enter="pick('props')" /></div>
        <div v-if="!n && !ps.length" class="col-4">
          <RuneTile v-if="!state.abp" empty title="+ Property rune" sub="Needs a potency rune first: one slot per +1" @click="pick('pot')" @keyup.enter="pick('pot')" />
          <RuneTile v-else empty title="No slots yet" sub="Slots come with attack or defense potency" style="cursor:default" />
        </div>
      </div>
      <template v-if="dormant.length && ['C', 'now'].includes(dorm.take)">
        <div class="row items-center q-mt-md"><div class="cc-label col text-amber-4">Dormant · no slot</div><q-btn v-if="dorm.take === 'C' && n" flat dense no-caps color="primary" label="Choose active runes…" @click="askFor(it)" /></div>
        <div class="text-caption text-grey-5 q-mb-xs">Still etched on the item; they do nothing until there is a slot.{{ dorm.take === 'now' ? ' Make one active to put it in a slot instead.' : '' }}</div>
        <div class="row q-col-gutter-sm">
          <div v-for="x in dormant" :key="x.name + x.i" class="col-4">
            <RuneTile :title="x.name" :sub="x.def?.fx" struck icon="bedtime">
              <q-menu anchor="bottom left" self="top left"><q-list dense style="min-width:240px">
                <q-item v-for="a in dorm.take === 'now' ? inSlots : []" :key="a.i" v-close-popup clickable @click="swapProps(it, x.i, a.i)"><q-item-section avatar><q-icon name="swap_vert" /></q-item-section><q-item-section>Make active instead of {{ a.name }}</q-item-section></q-item>
                <q-item v-close-popup clickable @click="move('props', x.i)"><q-item-section avatar><q-icon name="swap_horiz" /></q-item-section><q-item-section>Move to another item or a runestone…</q-item-section></q-item>
                <q-separator />
                <q-item v-close-popup clickable @click="removeRune(it, 'props', x.i)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section class="text-negative">Remove</q-item-section></q-item>
              </q-list></q-menu>
            </RuneTile>
          </div>
        </div>
      </template>
    </template>
    <div class="text-caption text-grey-6 q-mt-md">Moving a rune between items costs 10% of its price and takes a day; out of a runestone it is free.</div>
  </div>
</template>
