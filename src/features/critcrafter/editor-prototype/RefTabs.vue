<script setup>
import CondNum from '../conditions-prototype/CondNum.vue'
// The tabbed reference panel: Weapons, Defense, Gear, Spells, Feats, Actions, Details. What you use at the table.
import { ref, watch, computed } from 'vue'
import PetsTabA from '../pets-prototype/PetsTabA.vue'
import { petTodos } from '../pets-prototype/pets.js'
import CondBoard from '../conditions-prototype/CondBoard.vue'
import { EQUIP_ICON, RAISE_ICON } from './gearIcons.js'
import { inspect, state, engine, fmt, MAX_HANDS, handsInUse, toggleGrip, toggleEquip, toggleRaise, todos, issues, slotStatus, STATUS_TEXT, isHeldItem, notCarried } from './store.js'
import ReviewPanel from './ReviewPanel.vue'
import SpellsRoot from './SpellsRoot.vue'
// #668 gear and inventory: ?gear=A|B|C
import GearTabA from '../gear-prototype/GearTabA.vue'
import GearTabB from '../gear-prototype/GearTabB.vue'
import GearTabC from '../gear-prototype/GearTabC.vue'
import { gs, fullName, cat, isWearable, toggleWorn, bulkOf } from '../gear-prototype/gear.js'
import BulkVal from '../gear-prototype/BulkVal.vue'
// #673 runes on the cards: dormant / not-counted runes and free slots; shield numbers include the reinforcing rune
import RuneChips from '../runes-prototype/RuneChips.vue'
import { shieldStats } from '../runes-prototype/runeRules.js'
// #669 choices prototype
import { cx, subDef, subVal } from '../choices-prototype/choices.js'
import LearnedCard from '../choices-prototype/LearnedCard.vue'
import { imp, left as impLeft } from '../import-prototype/imp.js' // #698
import DetailsTab from '../choices-prototype/DetailsTab.vue'
import FeatSubInline from '../choices-prototype/FeatSubInline.vue'
import { RULES, ruleOfSlot, isDormant, rowTint, deleteDormant } from '../variants-prototype/variants.js' // #675
const dormant = computed(() => state.slots.filter((s) => s.kind === 'feat' && s.value && s.level <= state.level && isDormant(s)))
import { elsewhereTodos } from '../choices-prototype/choices.js'
// #668: held and worn gear that isn't a weapon, armor or shield, under a closed-by-default expansion on each tab
const carriedGear = () => state.gear.filter((g) => !notCarried(g) && !g.unsupported)
const otherHeld = computed(() => carriedGear().filter(isHeldItem))
const otherWorn = computed(() => carriedGear().filter(isWearable))
const flash = (uid) => (gs.flash === uid ? 'ep-flash' : '')
import PlanList from './PlanList.vue'
import { gone } from '../view-prototype/view.js' // #709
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
        <q-badge v-if="!gone && t === 'Feats' && (todos.length || issues.length)" color="warning" text-color="black" floating>{{ todos.length + issues.length }}</q-badge>
        <q-badge v-if="!gone && t === 'Pets' && petTodos.length" color="warning" text-color="black" floating>{{ petTodos.length }}</q-badge>
        <q-badge v-if="t === 'Details' && impLeft && imp.take !== 'B'" color="info" text-color="black" floating>{{ impLeft }}</q-badge>
        <q-badge v-if="!gone && t === 'Spells' && elsewhereTodos.some((x) => x.kind === 'spells')" color="warning" text-color="black" floating>{{ elsewhereTodos.filter((x) => x.kind === 'spells').length }}</q-badge>
      </q-tab>
    </q-tabs>
    <q-separator />
    <q-scroll-area ref="scroller" class="col">
    <q-tab-panels v-model="tab" animated class="bg-transparent q-px-sm q-pb-sm">
      <q-tab-panel name="Weapons" class="q-pa-sm">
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
      </q-tab-panel>
      <q-tab-panel name="Defense" class="q-pa-sm">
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
      </q-tab-panel>
      <q-tab-panel name="Gear" class="q-pa-sm"><GearTabB v-if="gs.variant === 'B'" /><GearTabC v-else-if="gs.variant === 'C'" /><GearTabA v-else /></q-tab-panel>
      <q-tab-panel name="Spells" class="q-pa-sm"><LearnedCard v-if="cx.variant === 'C'" /><SpellsRoot /></q-tab-panel>
      <q-tab-panel name="Feats" class="q-pa-sm">
        <q-banner v-if="!gone && todos.length" dense rounded class="bg-warning text-black q-mb-sm">You have {{ todos.length }} unselected choices up to this level in your plan.</q-banner>
        <q-list dense separator><q-item v-for="f in e.featList" :key="f.slot.id" clickable :style="rowTint(f.slot, false)" :class="{ 'ep-flash': cx.flash === 'sub' && subDef(f.slot) && !subVal(f.slot) }" @click="state.picking = f.slot.id"><q-item-section>{{ f.name || '— not selected —' }}<span v-if="cx.variant !== 'C' && subVal(f.slot)" class="text-grey-5 text-caption">{{ subVal(f.slot) }}</span><span v-else-if="cx.variant !== 'C' && subDef(f.slot)" class="text-warning text-caption">Choose a {{ subDef(f.slot).label.toLowerCase() }}</span></q-item-section>
          <q-item-section v-if="cx.variant === 'C' && subDef(f.slot)" side><FeatSubInline :feat-slot="f.slot" /></q-item-section>
          <q-item-section v-if="STATUS_TEXT[slotStatus(f.slot)] && slotStatus(f.slot) !== 'todo'" side><q-chip dense color="warning" text-color="black" icon="warning">{{ STATUS_TEXT[slotStatus(f.slot)] }}</q-chip></q-item-section>
          <q-item-section side><q-chip dense outline :icon="ruleOfSlot(f.slot) ? RULES[ruleOfSlot(f.slot)].icon : undefined" :style="ruleOfSlot(f.slot) ? { color: RULES[ruleOfSlot(f.slot)].color } : {}">L{{ f.level }} {{ f.cat.replace('-', ' ') }}</q-chip></q-item-section></q-item></q-list>
        <!-- #675 take B: dormant picks are listed apart, not counted. -->
        <q-expansion-item v-if="dormant.length" dense icon="bedtime" header-class="text-grey-5" :label="`Dormant (${dormant.length}): their variant rule is off`" class="q-mt-sm">
          <q-list dense><q-item v-for="s in dormant" :key="s.id" clickable class="ep-dormant" :style="rowTint(s, true)" @click="state.picking = s.id"><q-item-section style="text-decoration:line-through">{{ s.value }}</q-item-section><q-item-section side><q-chip dense outline>L{{ s.level }} {{ s.cat.replace('-', ' ') }}</q-chip></q-item-section><q-item-section side style="opacity:1"><q-btn data-edit flat round dense size="sm" icon="delete" color="negative" :aria-label="`Delete ${s.value}`" @click.stop="deleteDormant([s])"><q-tooltip>Delete {{ s.value }}</q-tooltip></q-btn></q-item-section></q-item></q-list>
        </q-expansion-item>
      </q-tab-panel>
      <q-tab-panel name="Actions" class="q-pa-sm">
        <div class="cc-label">From feats</div><q-list dense><q-item v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id"><q-item-section>{{ f.name }}</q-item-section><q-item-section side><q-chip dense outline>{{ f.act === 'R' ? 'Reaction' : '1 action' }}</q-chip></q-item-section></q-item></q-list>
        <div class="cc-label q-mt-sm">Basic</div><div class="text-grey-5">{{ e.basic.join(' · ') }}</div>
      </q-tab-panel>
      <q-tab-panel name="Details" class="q-pa-sm"><DetailsTab /><ReviewPanel /></q-tab-panel>
      <q-tab-panel name="Build" class="q-pa-sm"><PlanList /></q-tab-panel>
      <q-tab-panel name="Pets" class="q-pa-sm"><PetsTabA /></q-tab-panel>
      <q-tab-panel name="Conditions" class="q-pa-sm"><CondBoard /></q-tab-panel>
    </q-tab-panels>
    </q-scroll-area>
  </div>
</template>
