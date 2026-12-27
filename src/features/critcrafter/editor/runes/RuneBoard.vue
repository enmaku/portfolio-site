<script setup>
// #673: a slot board. Fundamental runes as tiles in a row; property runes as numbered sockets with a shelf of dormant runes
// (DormSockets). Every filled tile has a menu: Upgrade, Move to another item (transfer or swap), Move into a runestone,
// Remove. Changes apply at once (one undo entry each), like the rest of the editor.
import { computed } from 'vue'
import { state } from '../store/index.js'
import { kindOf, slotCount, propStatus, builtInProps, isSpecific, isInert, FUND, shieldStats } from './runeRules.js'
import { rs, fundFx, hasUpgrade, removeRune, runeName, slotsText } from './runes.js'
import RuneTile from './RuneTile.vue'
import AbpBand from './AbpBand.vue'
import DormSockets from './DormSockets.vue'
const props = defineProps({ it: { type: Object, required: true } })
const k = computed(() => kindOf(props.it))
const n = computed(() => slotCount(props.it))
const ps = computed(() => propStatus(props.it))
// #896: the item's own property runes, so a specific magic item's Runes dialog has something to show.
const own = computed(() => builtInProps(props.it))
const pick = (slot, idx = null) => { rs.pick = { uid: props.it.uid, slot, idx } }
const move = (slot, idx = null) => { rs.transfer = { uid: props.it.uid, slot, idx } }
const sh = computed(() => (k.value === 'shield' ? shieldStats(props.it) : null))
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <div>
    <q-banner v-if="isInert(it) && it.investable" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="diamond" /></template>Not invested: the runes on {{ it.nick || it.name }} do nothing.</q-banner>
    <div class="cc-label">{{ k === 'shield' ? 'Reinforcing rune' : 'Fundamental runes' }}</div>
    <AbpBand v-if="state.abp && k !== 'shield'" :it="it" />
    <div v-else class="row q-col-gutter-sm">
      <div v-for="[slot, label] in FUND[k]" :key="slot" class="col-6">
        <RuneTile v-if="it.runes[slot]" :title="runeName(k, slot, it.runes[slot])" :sub="fundFx(k, slot, it.runes[slot])" color="blue-grey" :aria-label="runeName(k, slot, it.runes[slot]) + ': rune menu'" menu>
          <q-menu anchor="bottom left" self="top left"><q-list v-roving role="none" dense style="min-width:220px">
            <q-item v-if="hasUpgrade(k, slot, it.runes[slot])" v-close-popup role="menuitem" clickable @click="pick(slot)"><q-item-section avatar><q-icon name="upgrade" /></q-item-section><q-item-section>Upgrade…</q-item-section></q-item>
            <q-item v-close-popup role="menuitem" clickable @click="move(slot)"><q-item-section avatar><q-icon name="swap_horiz" /></q-item-section><q-item-section>Move to another item or a runestone…</q-item-section></q-item>
            <q-separator />
            <q-item v-close-popup role="menuitem" clickable @click="removeRune(it, slot)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section class="text-negative">Remove</q-item-section></q-item>
          </q-list></q-menu>
        </RuneTile>
        <RuneTile v-else empty :title="'+ ' + label + ' rune'" :sub="slot === 'str' && !it.runes.pot ? 'Usually after a potency rune' : ''" @click="pick(slot)" />
      </div>
    </div>
    <div v-if="sh" class="text-caption text-grey-5 q-mt-xs">Hardness {{ sh.hardness }} · HP {{ sh.maxHp }} · BT {{ sh.bt }}. Shields take only a reinforcing rune.</div>

    <template v-if="k !== 'shield'">
      <div class="cc-label q-mt-md row items-center">Property runes<span class="text-grey-6 text-weight-regular q-ml-xs">· {{ slotsText(it) }}</span></div>
      <q-banner v-if="isSpecific(it)" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="warning" /></template>{{ it.nick || it.name }} is a specific magic item: it can't take property runes (GM Core p. 225).</q-banner>
      <DormSockets v-if="n || ps.length || own.length" :it="it" />
      <div v-else class="row q-col-gutter-sm">
        <div class="col-4">
          <RuneTile v-if="!state.abp" empty title="+ Property rune" sub="Needs a potency rune first: one slot per +1" @click="pick('pot')" />
          <RuneTile v-else empty title="No slots yet" sub="Slots come with attack or defense potency" still />
        </div>
      </div>
    </template>
    <div class="text-caption text-grey-6 q-mt-md">Moving a rune between items costs 10% of its price and takes a day; out of a runestone it is free.</div>
  </div>
</template>
