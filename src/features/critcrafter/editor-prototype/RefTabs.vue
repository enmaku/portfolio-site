<script setup>
import CondNum from '../conditions-prototype/CondNum.vue'
// The tabbed reference panel: Weapons, Defense, Gear, Spells, Feats, Actions, Details. What you use at the table.
import { ref, watch } from 'vue'
import PetsTabA from '../pets-prototype/PetsTabA.vue'
import { petTodos } from '../pets-prototype/pets.js'
import CondBoard from '../conditions-prototype/CondBoard.vue'
import { EQUIP_ICON, RAISE_ICON } from './gearIcons.js'
import { inspect, state, engine, fmt, MAX_HANDS, handsInUse, toggleGrip, toggleEquip, toggleRaise, todos, issues, slotStatus, STATUS_TEXT } from './store.js'
import ReviewPanel from './ReviewPanel.vue'
import SpellsRoot from './SpellsRoot.vue'
// #668 gear and inventory: ?gear=A|B|C
import GearTabA from '../gear-prototype/GearTabA.vue'
import GearTabB from '../gear-prototype/GearTabB.vue'
import GearTabC from '../gear-prototype/GearTabC.vue'
import { gs, fullName } from '../gear-prototype/gear.js'
const props = defineProps({ tabs: { type: Array, default: () => ['Weapons', 'Defense', 'Gear', 'Spells', 'Feats', 'Actions', 'Details'] } })
const tab = ref(props.tabs[0])
// The tab header stays put and only the panel scrolls; a newly chosen tab starts at the top.
const scroller = ref(null)
watch(tab, () => scroller.value?.setScrollPosition('vertical', 0))
watch(() => state.refTabReq, (t) => { if (t && props.tabs.includes(t)) { tab.value = t; state.refTabReq = null } }, { immediate: true })
const e = engine
</script>
<template>
  <div class="column no-wrap" style="height:100%">
    <q-tabs v-model="tab" dense align="left" class="col-auto q-px-sm q-pt-sm" active-color="primary" indicator-color="primary" narrow-indicator>
      <q-tab v-for="t in tabs" :key="t" :name="t" no-caps :label="t">
        <q-badge v-if="t === 'Conditions' && Object.values(state.conds).flat().length" color="deep-orange-10" floating>{{ Object.values(state.conds).flat().length }}</q-badge>
        <q-badge v-if="t === 'Feats' && (todos.length || issues.length)" color="warning" text-color="black" floating>{{ todos.length + issues.length }}</q-badge>
        <q-badge v-if="t === 'Pets' && petTodos.length" color="warning" text-color="black" floating>{{ petTodos.length }}</q-badge>
        <q-badge v-if="t === 'Details' && state.diffs.length" color="warning" text-color="black" floating>{{ state.diffs.length }}</q-badge>
      </q-tab>
    </q-tabs>
    <q-separator />
    <q-scroll-area ref="scroller" class="col">
    <q-tab-panels v-model="tab" animated class="bg-transparent q-px-sm q-pb-sm">
      <q-tab-panel name="Weapons" class="q-pa-sm">
        <div class="cc-label">Weapons · Hands {{ handsInUse() }}/{{ MAX_HANDS }}</div>
        <div v-for="w in e.weapons" :key="w.key" class="cc-card q-mb-sm" :style="w.item.on ? '' : 'opacity:.6'">
          <div class="row items-center no-wrap"><div class="col text-weight-bold">{{ fullName(w.item) }}</div><q-chip dense clickable :color="engine.byKey[w.key].condDelta ? 'grey-10' : 'primary'" text-color="white" @click="inspect(w.key)">Strike&nbsp;<CondNum :row="engine.byKey[w.key]">{{ fmt(w.atk) }}</CondNum></q-chip>
            <span class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--tap': w.item.versatile }" @click.stop="w.item.versatile && toggleGrip(w.item)"><q-icon v-if="w.item.versatile" name="swap_horiz" size="16px" class="q-mr-xs" /><q-icon v-for="i in w.item.grip" :key="i" name="pan_tool" size="20px" /></span>
            <span class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': w.item.on }" @click.stop="toggleEquip(w.item)"><q-icon :name="EQUIP_ICON.weapon" size="30px" /><q-tooltip>{{ w.item.on ? 'Held: tap to put away' : 'Tap to hold' }}</q-tooltip></span></div>
          <div>Damage {{ w.dmg }}</div><div class="text-caption text-grey-5">{{ w.traits.join(', ') }}</div></div>
        <div class="text-caption text-grey-5">Simple weapons: trained. Unarmed attacks: trained. Tap the sword to hold or put away; versatile grips swap with the arrows.</div>
      </q-tab-panel>
      <q-tab-panel name="Defense" class="q-pa-sm">
        <div class="cc-label">Armor</div>
        <div v-for="g in state.gear.filter((x) => x.kind === 'armor')" :key="g.name" class="cc-card q-mb-sm row no-wrap items-center" :style="g.on ? '' : 'opacity:.6'"><div class="col"><b>{{ g.name }}</b><div class="text-caption text-grey-5">{{ g.sub || (g.ac ? 'Item +' + g.ac : 'No armor · Dex ' + fmt(e.mods.Dex)) }}</div></div>
          <span class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.on }" @click.stop="toggleEquip(g)"><q-icon :name="EQUIP_ICON.armor" size="30px" /><q-tooltip>{{ g.on ? 'Worn' : 'Tap to wear' }}</q-tooltip></span></div>
        <div class="cc-label q-mt-md">Shields · Hands {{ handsInUse() }}/{{ MAX_HANDS }}</div>
        <div v-for="g in state.gear.filter((x) => x.kind === 'shield')" :key="g.name" class="cc-card q-mb-sm" :style="g.on ? '' : 'opacity:.6'">
          <div class="row no-wrap items-center"><div class="col"><b>{{ g.name }}</b><div class="text-caption text-grey-5">{{ g.raised ? 'Raised, +' + g.ac + ' AC' : g.on ? 'Lowered' : 'Not equipped' }} · Hardness {{ g.hardness }} · HP {{ g.hp }}/{{ g.maxHp }} · BT {{ g.bt }}</div></div>
            <span class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--dim': g.buckler && !g.raised }"><q-icon name="pan_tool" size="20px" /></span>
            <span class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.raised, 'cc-equip--locked': !g.on }" @click.stop="toggleRaise(g)"><q-icon :name="RAISE_ICON" size="30px" /><q-tooltip>{{ g.raised ? 'Raised: tap to lower' : 'Tap to raise' }}</q-tooltip></span>
            <span class="cc-equip row items-center justify-center" :class="{ 'cc-equip--on': g.on }" @click.stop="toggleEquip(g)"><q-icon :name="EQUIP_ICON.shield" size="30px" /><q-tooltip>{{ g.on ? 'Equipped: tap to remove' : 'Tap to equip' }}</q-tooltip></span></div></div>
        <div class="cc-card q-mt-sm text-caption text-grey-5">AC {{ e.byKey.ac.value }}: tap the AC tile for the breakdown.</div>
      </q-tab-panel>
      <q-tab-panel name="Gear" class="q-pa-sm"><GearTabB v-if="gs.variant === 'B'" /><GearTabC v-else-if="gs.variant === 'C'" /><GearTabA v-else /></q-tab-panel>
      <q-tab-panel name="Spells" class="q-pa-sm"><SpellsRoot /></q-tab-panel>
      <q-tab-panel name="Feats" class="q-pa-sm">
        <q-banner v-if="todos.length" dense rounded class="bg-warning text-black q-mb-sm">You have {{ todos.length }} unselected choices up to this level in your plan.</q-banner>
        <q-list dense separator><q-item v-for="f in e.featList" :key="f.slot.id" clickable @click="state.picking = f.slot.id"><q-item-section>{{ f.name || '— not selected —' }}</q-item-section>
          <q-item-section v-if="STATUS_TEXT[slotStatus(f.slot)] && slotStatus(f.slot) !== 'todo'" side><q-chip dense color="warning" text-color="black" icon="warning">{{ STATUS_TEXT[slotStatus(f.slot)] }}</q-chip></q-item-section>
          <q-item-section side><q-chip dense outline>L{{ f.level }} {{ f.cat.replace('-', ' ') }}</q-chip></q-item-section></q-item></q-list>
      </q-tab-panel>
      <q-tab-panel name="Actions" class="q-pa-sm">
        <div class="cc-label">From feats</div><q-list dense><q-item v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id"><q-item-section>{{ f.name }}</q-item-section><q-item-section side><q-chip dense outline>{{ f.act === 'R' ? 'Reaction' : '1 action' }}</q-chip></q-item-section></q-item></q-list>
        <div class="cc-label q-mt-sm">Basic</div><div class="text-grey-5">{{ e.basic.join(' · ') }}</div>
      </q-tab-panel>
      <q-tab-panel name="Details" class="q-pa-sm"><ReviewPanel /></q-tab-panel>
      <q-tab-panel name="Pets" class="q-pa-sm"><PetsTabA /></q-tab-panel>
      <q-tab-panel name="Conditions" class="q-pa-sm"><CondBoard /></q-tab-panel>
    </q-tab-panels>
    </q-scroll-area>
  </div>
</template>
