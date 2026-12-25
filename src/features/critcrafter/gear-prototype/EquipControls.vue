<script setup>
// PROTOTYPE (#668). The state toggles for one inventory item, the same glyphs and rules as the Weapons and Defense tabs
// (hands, held, worn, raised), plus worn for containers and worn items and the invest gem. Tapping is table state.
import { computed } from 'vue'
import { EQUIP_ICON, RAISE_ICON } from '../editor-prototype/gearIcons.js'
import { toggleEquip, toggleRaise, toggleGrip, isWeapon } from '../editor-prototype/store.js'
import { cat, investable, toggleInvest, toggleWorn, investedCount, INVEST_LIMIT } from './gear.js'
const props = defineProps({ it: { type: Object, required: true }, size: { type: String, default: '26px' }, hideHands: Boolean })
const c = computed(() => cat(props.it))
const wearable = computed(() => !!(c.value.container || c.value.usage || c.value.invested) && !c.value.armor)
</script>
<template>
  <div data-play class="row no-wrap items-center" @click.stop>
    <template v-if="isWeapon(it) && it.grip">
      <span v-if="!hideHands" class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--tap': it.versatile }" @click="it.versatile && toggleGrip(it)"><q-tooltip>{{ it.versatile ? `${it.grip}-handed grip: tap to switch to ${it.grip === 1 ? 2 : 1} hands` : `${it.grip} hand${it.grip > 1 ? 's' : ''}` }}</q-tooltip><q-icon v-if="it.versatile" name="swap_horiz" size="16px" class="q-mr-xs" /><q-icon v-for="i in it.grip" :key="i" name="pan_tool" size="20px" /></span>
      <span class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.on }" @click="toggleEquip(it)"><q-icon :name="EQUIP_ICON.weapon" :size="size" /><q-tooltip>{{ it.on ? 'Held: tap to put away' : 'Tap to hold' }}</q-tooltip></span>
    </template>
    <span v-if="it.kind === 'armor'" class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.on }" @click="toggleEquip(it)"><q-icon :name="EQUIP_ICON.armor" :size="size" /><q-tooltip>{{ it.on ? 'Worn' : 'Tap to wear' }}</q-tooltip></span>
    <template v-if="it.kind === 'shield'">
      <span v-if="!hideHands" class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--dim': it.buckler && !it.raised }"><q-icon name="pan_tool" size="20px" /><q-tooltip>{{ it.buckler ? 'Takes a hand only while raised' : 'Takes a hand while equipped' }}</q-tooltip></span>
      <span class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.raised, 'cc-equip--locked': !it.on }" @click="toggleRaise(it)"><q-icon :name="RAISE_ICON" :size="size" /><q-tooltip>{{ it.raised ? 'Raised: tap to lower' : 'Tap to raise' }}</q-tooltip></span>
      <span class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.on }" @click="toggleEquip(it)"><q-icon :name="EQUIP_ICON.shield" :size="size" /><q-tooltip>{{ it.on ? 'Equipped: tap to remove' : 'Tap to equip' }}</q-tooltip></span>
    </template>
    <span v-if="wearable" class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.worn }" @click="toggleWorn(it)"><q-icon :name="c.container ? 'backpack' : 'checkroom'" :size="size" /><q-tooltip>{{ it.worn ? 'Worn: tap to take off' : 'Tap to wear' }}</q-tooltip></span>
    <span v-if="investable(it)" class="cc-equip row items-center justify-center" style="min-width:36px;min-height:36px" :class="{ 'cc-equip--on': it.invested }" @click="toggleInvest(it)"><q-icon name="diamond" :size="size" :color="it.invested && investedCount() > INVEST_LIMIT ? 'warning' : undefined" /><q-tooltip>{{ it.invested ? `Invested (${investedCount()}/${INVEST_LIMIT}): tap to uninvest` : `Tap to invest (${investedCount()}/${INVEST_LIMIT} invested)` }}</q-tooltip></span>
  </div>
</template>
