<script setup>
// The Weapons tab: every carried weapon with its Strike and what is in hand; other held items under an expansion (#668).
import { computed } from 'vue'
import CondNum from '../conditions/CondNum.vue'
import { EQUIP_ICON } from '../shell/gearIcons.js'
import { inspect, engine, fmt, MAX_HANDS, handsInUse, toggleGrip, toggleEquip, isHeldItem } from '../store/index.js'
import { gs, fullName, bulkOf, carriedGear, flashOf as flash } from './gear.js'
import BulkVal from './BulkVal.vue'
import RuneChips from '../runes/RuneChips.vue'
const e = engine
const otherHeld = computed(() => carriedGear().filter(isHeldItem))
</script>
<template>
  <div class="cc-label">Weapons · Hands {{ handsInUse() }}/{{ MAX_HANDS }}</div>
  <div v-for="w in e.weapons" :key="w.key" :data-gear-uid="w.item.uid" class="cc-card q-mb-sm cursor-pointer" :class="flash(w.item.uid)" :style="w.item.on ? '' : 'opacity:.6'" @click="gs.detail = w.item.uid">
    <div class="row items-center no-wrap"><div class="col text-weight-bold">{{ fullName(w.item) }}</div><q-chip dense clickable :color="engine.byKey[w.key].condDelta ? 'grey-10' : 'primary'" text-color="white" @click.stop="inspect(w.key)">Strike&nbsp;<CondNum :row="engine.byKey[w.key]">{{ fmt(w.atk) }}</CondNum></q-chip>
      <span data-play class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--tap': w.item.versatile }" @click.stop="w.item.versatile && toggleGrip(w.item)"><q-icon v-if="w.item.versatile" name="swap_horiz" size="16px" class="q-mr-xs" /><q-icon v-for="i in w.item.grip" :key="i" name="pan_tool" size="20px" /></span>
      <span data-play class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': w.item.on }" @click.stop="toggleEquip(w.item)"><q-icon :name="EQUIP_ICON.weapon" size="30px" /><q-tooltip>{{ w.item.on ? 'Held: tap to put away' : 'Tap to hold' }}</q-tooltip></span></div>
    <div>Damage {{ w.dmg }}</div><div class="text-caption text-grey-5">{{ w.traits.join(', ') }}</div><RuneChips :it="w.item" /></div>
  <q-expansion-item v-if="otherHeld.length" v-model="gs.otherOpen.Weapons" dense dark class="cc-card q-mb-sm" header-class="q-px-sm" :label="`Other held items · ${otherHeld.length}`">
    <q-list dense separator><q-item v-for="g in otherHeld" :key="g.uid" :data-gear-uid="g.uid" clickable class="q-px-sm" :class="flash(g.uid)" :style="g.on ? '' : 'opacity:.6'" @click="gs.detail = g.uid">
      <q-item-section><q-item-label>{{ fullName(g) }}</q-item-label><q-item-label caption>{{ g.on ? 'Held' : 'Not held' }} · <BulkVal :v="bulkOf(g)" /></q-item-label></q-item-section>
      <q-item-section side><span class="row no-wrap items-center" @click.stop><span class="cc-hands row no-wrap items-center"><q-icon name="pan_tool" size="20px" /></span><span data-play class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.on }" @click="toggleEquip(g)"><q-icon name="back_hand" size="26px" /><q-tooltip>{{ g.on ? 'Held: tap to put away' : 'Tap to hold' }}</q-tooltip></span></span></q-item-section>
    </q-item></q-list>
  </q-expansion-item>
  <div class="text-caption text-grey-5">Simple weapons: trained. Unarmed attacks: trained.<span data-playonly> Tap the sword to hold or put away; versatile grips swap with the arrows.</span></div>
</template>
