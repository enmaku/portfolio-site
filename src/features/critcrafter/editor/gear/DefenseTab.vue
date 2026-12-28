<script setup>
// The Defense tab: armor, shields, other worn items (#668) and resistances, weaknesses and immunities.
import { computed } from 'vue'
import { EQUIP_ICON, RAISE_ICON } from '../shell/gearIcons.js'
import { state, engine as e, fmt, MAX_HANDS, handsInUse, toggleEquip, toggleRaise, shieldHp } from '../store/index.js'
import { gs, fullName, cat, isWearable, toggleWorn, carriedGear, flashOf as flash, apexNote } from './gear.js'
import RuneChips from '../runes/RuneChips.vue'
import EquipToggle from './EquipToggle.vue'
import CondNum from '../conditions/CondNum.vue'
import HitButton from '../a11y/HitButton.vue'
import { vRoving } from '../a11y/roving.js'
const otherWorn = computed(() => carriedGear().filter(isWearable))
const shields = computed(() => carriedGear().filter((x) => x.kind === 'shield').map((g) => ({ g, s: shieldHp(g.uid) })))
const openShield = (g, mode) => { state.hpShield = { uid: g.uid, mode }; state.hpDialog = true }
</script>
<template>
  <div class="cc-label">Armor</div>
  <div v-for="g in carriedGear().filter((x) => x.kind === 'armor')" :key="g.uid" :data-gear-uid="g.uid" class="cc-card ep-hitcard q-mb-sm row no-wrap items-center cursor-pointer" :class="[flash(g.uid), g.on ? '' : 'ep-off']" @click="gs.detail = g.uid"><div class="col"><HitButton><b>{{ fullName(g) }}</b></HitButton><div class="text-caption text-grey-5">{{ g.sub || (g.ac ? 'Item +' + g.ac : 'No armor · Dex ' + fmt(e.mods.Dex)) }}</div><RuneChips :it="g" /></div>
    <EquipToggle :on="!!g.on" :icon="EQUIP_ICON.armor" :label="`${fullName(g)}: worn`" :tip="g.on ? 'Worn' : 'Tap to wear'" @toggle="toggleEquip(g)" /></div>
  <div class="cc-label q-mt-md">Shields · Hands {{ handsInUse() }}/{{ MAX_HANDS }}</div>
  <div v-for="{ g, s } in shields" :key="g.uid" :data-gear-uid="g.uid" class="cc-card ep-hitcard q-mb-sm cursor-pointer" :class="[flash(g.uid), g.on ? '' : 'ep-off']" @click="gs.detail = g.uid">
    <div class="row no-wrap items-center"><div class="col"><HitButton><b>{{ fullName(g) }}</b></HitButton><div class="text-caption text-grey-5">{{ g.raised ? 'Raised, +' + g.ac + ' AC' : g.on ? 'Lowered' : 'Not equipped' }} · Hardness {{ s.hardness }} · HP {{ s.hp }}/{{ s.max }} · BT {{ s.bt }}<b v-if="s.broken" class="text-red-3"> · BROKEN</b></div></div>
      <span role="img" aria-label="1 hand" class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--dim': g.buckler && !g.raised }"><q-icon name="pan_tool" size="20px" /></span>
      <EquipToggle :on="!!g.raised" :locked="!g.on" :icon="RAISE_ICON" :label="`${fullName(g)}: raised`" :tip="g.raised ? 'Raised: tap to lower' : 'Tap to raise'" @toggle="toggleRaise(g)" />
      <EquipToggle :on="!!g.on" :icon="EQUIP_ICON.shield" :label="`${fullName(g)}: equipped`" :tip="g.on ? 'Equipped: tap to remove' : 'Tap to equip'" @toggle="toggleEquip(g)" /></div>
    <div class="row q-gutter-sm q-mt-xs">
      <q-btn v-for="[mode, label] in [['damage', 'Damage Shield'], ['repair', 'Repair Shield']]" :key="mode" data-play outline no-caps dense size="sm" class="q-px-sm" style="min-height:24px" :label="label" :aria-label="`${label}: ${fullName(g)}`" @click.stop="openShield(g, mode)" @keyup.stop /></div></div>
  <q-expansion-item v-if="otherWorn.length" v-model="gs.otherOpen.Defense" dense dark class="cc-card q-mt-md q-mb-sm" header-class="q-px-sm" :label="`Other worn items · ${otherWorn.length}`">
    <q-list v-roving dense separator><q-item v-for="g in otherWorn" :key="g.uid" :data-gear-uid="g.uid" clickable tabindex="-1" class="q-px-sm ep-hitcard" :class="[flash(g.uid), g.worn ? '' : 'ep-off']" @click="gs.detail = g.uid">
      <q-item-section><q-item-label><HitButton>{{ fullName(g) }}</HitButton></q-item-label><q-item-label caption>{{ g.worn ? 'Worn' : 'Not worn' }}{{ g.invested ? ' · invested' : '' }}{{ g.unsupported ? ' · unsupported, kept as imported' : '' }}{{ cat(g).usage ? ' · ' + cat(g).usage : '' }}</q-item-label><q-item-label v-if="apexNote(g)" caption>{{ apexNote(g) }}</q-item-label></q-item-section>
      <q-item-section side><EquipToggle :on="!!g.worn" :icon="cat(g).container ? 'backpack' : 'checkroom'" size="26px" :label="`${fullName(g)}: worn`" :tip="g.worn ? 'Worn: tap to take off' : 'Tap to wear'" @toggle="toggleWorn(g)" /></q-item-section>
    </q-item></q-list>
  </q-expansion-item>
  <div v-if="e.resist.length" class="cc-card q-mt-sm"><div class="cc-label">Resistances</div><span v-for="r in e.resist" :key="r.type" class="q-mr-md">{{ r.type }} {{ r.v }} <span class="text-caption text-grey-5">({{ r.from }})</span></span></div>
  <div v-for="[title, list] in [['Weaknesses', e.weaknesses], ['Immunities', e.immunities]].filter(([, l]) => l.length)" :key="title" class="cc-card q-mt-sm"><div class="cc-label">{{ title }}</div><span v-for="w in list" :key="w.type" class="q-mr-md">{{ w.label.toLowerCase() }} {{ w.value }} <span class="text-caption text-grey-5">({{ w.from }})</span></span></div>
  <div class="cc-card q-mt-sm text-caption text-grey-5">AC <CondNum :row="e.byKey.ac">{{ e.byKey.ac.value }}</CondNum>: tap the AC tile for the breakdown.</div>
</template>
