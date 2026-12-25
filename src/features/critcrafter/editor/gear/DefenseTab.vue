<script setup>
// The Defense tab: armor, shields, other worn items (#668) and resistances from runes.
import { computed } from 'vue'
import { EQUIP_ICON, RAISE_ICON } from '../shell/gearIcons.js'
import { engine as e, fmt, MAX_HANDS, handsInUse, toggleEquip, toggleRaise } from '../store/index.js'
import { gs, fullName, cat, isWearable, toggleWorn, carriedGear, flashOf as flash } from './gear.js'
import RuneChips from '../runes/RuneChips.vue'
import { shieldStats } from '../runes/runeRules.js'
const otherWorn = computed(() => carriedGear().filter(isWearable))
</script>
<template>
  <div class="cc-label">Armor</div>
  <div v-for="g in carriedGear().filter((x) => x.kind === 'armor')" :key="g.uid" :data-gear-uid="g.uid" class="cc-card q-mb-sm row no-wrap items-center cursor-pointer" :class="flash(g.uid)" :style="g.on ? '' : 'opacity:.6'" @click="gs.detail = g.uid"><div class="col"><b>{{ fullName(g) }}</b><div class="text-caption text-grey-5">{{ g.sub || (g.ac ? 'Item +' + g.ac : 'No armor · Dex ' + fmt(e.mods.Dex)) }}</div><RuneChips :it="g" /></div>
    <span data-play class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.on }" @click.stop="toggleEquip(g)"><q-icon :name="EQUIP_ICON.armor" size="30px" /><q-tooltip>{{ g.on ? 'Worn' : 'Tap to wear' }}</q-tooltip></span></div>
  <div class="cc-label q-mt-md">Shields · Hands {{ handsInUse() }}/{{ MAX_HANDS }}</div>
  <div v-for="g in carriedGear().filter((x) => x.kind === 'shield')" :key="g.uid" :data-gear-uid="g.uid" class="cc-card q-mb-sm cursor-pointer" :class="flash(g.uid)" :style="g.on ? '' : 'opacity:.6'" @click="gs.detail = g.uid">
    <div class="row no-wrap items-center"><div class="col"><b>{{ fullName(g) }}</b><div class="text-caption text-grey-5">{{ g.raised ? 'Raised, +' + g.ac + ' AC' : g.on ? 'Lowered' : 'Not equipped' }} · Hardness {{ shieldStats(g).hardness }} · HP {{ g.hp }}/{{ shieldStats(g).maxHp }} · BT {{ shieldStats(g).bt }}</div></div>
      <span class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--dim': g.buckler && !g.raised }"><q-icon name="pan_tool" size="20px" /></span>
      <span data-play class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.raised, 'cc-equip--locked': !g.on }" @click.stop="toggleRaise(g)"><q-icon :name="RAISE_ICON" size="30px" /><q-tooltip>{{ g.raised ? 'Raised: tap to lower' : 'Tap to raise' }}</q-tooltip></span>
      <span data-play class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.on }" @click.stop="toggleEquip(g)"><q-icon :name="EQUIP_ICON.shield" size="30px" /><q-tooltip>{{ g.on ? 'Equipped: tap to remove' : 'Tap to equip' }}</q-tooltip></span></div></div>
  <q-expansion-item v-if="otherWorn.length" v-model="gs.otherOpen.Defense" dense dark class="cc-card q-mt-md q-mb-sm" header-class="q-px-sm" :label="`Other worn items · ${otherWorn.length}`">
    <q-list dense separator><q-item v-for="g in otherWorn" :key="g.uid" :data-gear-uid="g.uid" clickable class="q-px-sm" :class="flash(g.uid)" :style="g.worn ? '' : 'opacity:.6'" @click="gs.detail = g.uid">
      <q-item-section><q-item-label>{{ fullName(g) }}</q-item-label><q-item-label caption>{{ g.worn ? 'Worn' : 'Not worn' }}{{ g.invested ? ' · invested' : '' }}{{ cat(g).usage ? ' · ' + cat(g).usage : '' }}</q-item-label></q-item-section>
      <q-item-section side><span data-play class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.worn }" @click.stop="toggleWorn(g)"><q-icon :name="cat(g).container ? 'backpack' : 'checkroom'" size="26px" /><q-tooltip>{{ g.worn ? 'Worn: tap to take off' : 'Tap to wear' }}</q-tooltip></span></q-item-section>
    </q-item></q-list>
  </q-expansion-item>
  <div v-if="e.resist.length" class="cc-card q-mt-sm"><div class="cc-label">Resistances</div><span v-for="r in e.resist" :key="r.type" class="q-mr-md">{{ r.type }} {{ r.v }} <span class="text-caption text-grey-5">({{ r.from }} rune)</span></span></div>
  <div class="cc-card q-mt-sm text-caption text-grey-5">AC {{ e.byKey.ac.value }}: tap the AC tile for the breakdown.</div>
</template>
