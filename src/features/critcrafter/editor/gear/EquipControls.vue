<script setup>
// #668: the state toggles for one inventory item, the same glyphs and rules as the Weapons and Defense tabs
// (hands, held, worn, raised), plus worn for containers and worn items and the invest gem. Tapping is table state.
import { computed } from 'vue'
import { EQUIP_ICON, RAISE_ICON } from '../shell/gearIcons.js'
import { toggleEquip, toggleRaise, isWeapon } from '../store/index.js'
import { cat, fullName, investable, toggleInvest, toggleWorn, investedCount, INVEST_LIMIT } from './gear.js'
import EquipToggle from './EquipToggle.vue'
import GripHands from './GripHands.vue'
const props = defineProps({ it: { type: Object, required: true }, size: { type: String, default: '26px' }, hideHands: Boolean })
const c = computed(() => cat(props.it))
const wearable = computed(() => !!(c.value.container || c.value.usage || c.value.invested) && !c.value.armor)
</script>
<template>
  <div data-play class="row no-wrap items-center" @click.stop>
    <template v-if="isWeapon(it) && it.grip">
      <GripHands v-if="!hideHands" :it="it" />
      <EquipToggle small :size="size" :on="!!it.on" :icon="EQUIP_ICON.weapon" :label="`${fullName(it)}: held`" :tip="it.on ? 'Held: tap to put away' : 'Tap to hold'" @toggle="toggleEquip(it)" />
    </template>
    <EquipToggle v-if="it.kind === 'armor'" small :size="size" :on="!!it.on" :icon="EQUIP_ICON.armor" :label="`${fullName(it)}: worn`" :tip="it.on ? 'Worn' : 'Tap to wear'" @toggle="toggleEquip(it)" />
    <template v-if="it.kind === 'shield'">
      <span v-if="!hideHands" role="img" :aria-label="it.buckler ? '1 hand, only while raised' : '1 hand'" class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--dim': it.buckler && !it.raised }"><q-icon name="pan_tool" size="20px" /><q-tooltip>{{ it.buckler ? 'Takes a hand only while raised' : 'Takes a hand while equipped' }}</q-tooltip></span>
      <EquipToggle small :size="size" :on="!!it.raised" :locked="!it.on" :icon="RAISE_ICON" :label="`${fullName(it)}: raised`" :tip="it.raised ? 'Raised: tap to lower' : 'Tap to raise'" @toggle="toggleRaise(it)" />
      <EquipToggle small :size="size" :on="!!it.on" :icon="EQUIP_ICON.shield" :label="`${fullName(it)}: equipped`" :tip="it.on ? 'Equipped: tap to remove' : 'Tap to equip'" @toggle="toggleEquip(it)" />
    </template>
    <EquipToggle v-if="wearable" small :size="size" :on="!!it.worn" :icon="c.container ? 'backpack' : 'checkroom'" :label="`${fullName(it)}: worn`" :tip="it.worn ? 'Worn: tap to take off' : 'Tap to wear'" @toggle="toggleWorn(it)" />
    <EquipToggle v-if="investable(it)" small :size="size" :on="!!it.invested" icon="diamond" :color="it.invested && investedCount() > INVEST_LIMIT ? 'warning' : undefined" :label="`${fullName(it)}: invested`" :tip="it.invested ? `Invested (${investedCount()}/${INVEST_LIMIT}): tap to uninvest` : `Tap to invest (${investedCount()}/${INVEST_LIMIT} invested)`" @toggle="toggleInvest(it)" />
  </div>
</template>
