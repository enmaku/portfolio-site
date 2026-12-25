<script setup>
// The Weapons tab: every carried weapon with its Strike and what is in hand; other held items under an expansion (#668).
import { computed } from 'vue'
import CondNum from '../conditions/CondNum.vue'
import { EQUIP_ICON } from '../shell/gearIcons.js'
import { inspect, engine, view, fmt, MAX_HANDS, handsInUse, toggleEquip, isHeldItem } from '../store/index.js'
import { gs, fullName, bulkOf, carriedGear, flashOf as flash } from './gear.js'
import BulkVal from './BulkVal.vue'
import RuneChips from '../runes/RuneChips.vue'
import EquipToggle from './EquipToggle.vue'
import GripHands from './GripHands.vue'
import HitButton from '../a11y/HitButton.vue'
import ChipBtn from '../a11y/ChipBtn.vue'
import { vRoving } from '../a11y/roving.js'
const e = engine
// "Simple and martial weapons, unarmed attacks: expert. Advanced weapons: trained." What one weapon is better at is on its card.
const NAMES = { simple: 'simple weapons', martial: 'martial weapons', advanced: 'advanced weapons', unarmed: 'unarmed attacks' }
const RANK = ['untrained', 'trained', 'expert', 'master', 'legendary']
const proficiencies = computed(() => {
  const ranks = view.value?.sheet.proficiencies.attacks
  if (!ranks) return ''
  const groups = [4, 3, 2, 1, 0].map((r) => [Object.keys(NAMES).filter((k) => ranks[k] === r).map((k) => NAMES[k]).join(', '), RANK[r]]).filter(([names]) => names)
  return groups.map(([names, rank]) => `${names[0].toUpperCase()}${names.slice(1)}: ${rank}.`).join(' ')
})
const otherHeld = computed(() => carriedGear().filter(isHeldItem))
</script>
<template>
  <div class="cc-label">Weapons · Hands {{ handsInUse() }}/{{ MAX_HANDS }}</div>
  <div v-for="w in e.weapons" :key="w.key" :data-gear-uid="w.item.uid" class="cc-card ep-hitcard q-mb-sm cursor-pointer" :class="flash(w.item.uid)" :style="w.item.on ? '' : 'opacity:.6'" @click="gs.detail = w.item.uid">
    <div class="row items-center no-wrap"><div class="col text-weight-bold"><HitButton>{{ fullName(w.item) }}</HitButton></div><ChipBtn dense :aria-label="`${fullName(w.item)}: Strike ${fmt(w.atk)}, show the breakdown`" :color="engine.byKey[w.key].condDelta ? 'grey-10' : 'primary'" text-color="white" @click.stop="inspect(w.key)">Strike&nbsp;<CondNum :row="engine.byKey[w.key]">{{ fmt(w.atk) }}</CondNum></ChipBtn>
      <GripHands :it="w.item" />
      <EquipToggle :on="!!w.item.on" :icon="EQUIP_ICON.weapon" :label="`${fullName(w.item)}: held`" :tip="w.item.on ? 'Held: tap to put away' : 'Tap to hold'" @toggle="toggleEquip(w.item)" /></div>
    <div>Damage {{ w.dmg }}</div><div class="text-caption text-grey-5">{{ [w.rank, ...w.traits].join(', ') }}</div><RuneChips :it="w.item" /></div>
  <q-expansion-item v-if="otherHeld.length" v-model="gs.otherOpen.Weapons" dense dark class="cc-card q-mb-sm" header-class="q-px-sm" :label="`Other held items · ${otherHeld.length}`">
    <q-list v-roving dense separator><q-item v-for="g in otherHeld" :key="g.uid" :data-gear-uid="g.uid" clickable tabindex="-1" class="q-px-sm ep-hitcard" :class="flash(g.uid)" :style="g.on ? '' : 'opacity:.6'" @click="gs.detail = g.uid">
      <q-item-section><q-item-label><HitButton>{{ fullName(g) }}</HitButton></q-item-label><q-item-label caption>{{ g.on ? 'Held' : 'Not held' }} · <BulkVal :v="bulkOf(g)" /></q-item-label></q-item-section>
      <q-item-section side><span class="row no-wrap items-center" @click.stop><GripHands :it="g" /><EquipToggle :on="!!g.on" icon="back_hand" size="26px" :label="`${fullName(g)}: held`" :tip="g.on ? 'Held: tap to put away' : 'Tap to hold'" @toggle="toggleEquip(g)" /></span></q-item-section>
    </q-item></q-list>
  </q-expansion-item>
  <div class="text-caption text-grey-5">{{ proficiencies }}<span data-playonly> Tap the sword to hold or put away; versatile grips swap with the arrows.</span></div>
</template>
