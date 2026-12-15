<script setup>
// The tabbed reference panel: Weapons, Defense, Gear, Spells, Feats, Actions, Details. What you use at the table.
import { ref } from 'vue'
import { state, engine, fmt, todos, issues, slotStatus, STATUS_TEXT } from './store.js'
import ReviewPanel from './ReviewPanel.vue'
const props = defineProps({ tabs: { type: Array, default: () => ['Weapons', 'Defense', 'Gear', 'Spells', 'Feats', 'Actions', 'Details'] } })
const tab = ref(props.tabs[0])
const e = engine
</script>
<template>
  <div class="column no-wrap" style="height:100%">
    <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" narrow-indicator>
      <q-tab v-for="t in tabs" :key="t" :name="t" no-caps :label="t">
        <q-badge v-if="t === 'Feats' && (todos.length || issues.length)" color="warning" text-color="black" floating>{{ todos.length + issues.length }}</q-badge>
        <q-badge v-if="t === 'Details' && state.diffs.length" color="warning" text-color="black" floating>{{ state.diffs.length }}</q-badge>
      </q-tab>
    </q-tabs>
    <q-separator />
    <q-tab-panels v-model="tab" animated class="col bg-transparent" style="overflow:auto">
      <q-tab-panel name="Weapons" class="q-pa-sm">
        <q-card v-for="w in e.weapons" :key="w.name" flat bordered class="q-mb-sm"><q-card-section class="q-py-sm"><div class="row items-center"><div class="col text-weight-bold">{{ w.name }}</div><q-chip dense color="primary" text-color="white">Strike {{ fmt(w.atk) }}</q-chip></div><div>Damage {{ w.dmg }}</div><div class="text-caption text-grey-5">{{ w.traits.join(', ') }}</div></q-card-section></q-card>
        <div class="text-caption text-grey-5">Simple weapons: trained. Unarmed attacks: trained.</div>
      </q-tab-panel>
      <q-tab-panel name="Defense" class="q-pa-sm">
        <q-card flat bordered class="q-mb-sm"><q-card-section><b>Unarmored</b> (trained)<div class="text-caption text-grey-5">Base 10 · Item +0 · Dex {{ fmt(e.mods.Dex) }} · Proficiency +{{ 2 + e.L }}</div></q-card-section></q-card>
        <q-card flat bordered><q-card-section>No shield</q-card-section></q-card>
      </q-tab-panel>
      <q-tab-panel name="Gear" class="q-pa-sm"><q-list dense separator><q-item v-for="g in e.gear" :key="g[0]"><q-item-section>{{ g[0] }}</q-item-section><q-item-section side>x{{ g[1] }}</q-item-section><q-item-section side><q-chip dense outline>Bulk {{ g[2] }}</q-chip></q-item-section></q-item></q-list></q-tab-panel>
      <q-tab-panel name="Spells" class="q-pa-sm">
        <q-card flat bordered class="q-mb-sm"><q-card-section class="q-py-sm"><b>Arcane prepared</b> · DC {{ e.byKey.spelldc.value }} · attack {{ fmt(e.byKey.spellatk.value) }}</q-card-section></q-card>
        <div class="text-overline text-primary">Cantrips</div><div>{{ e.spells.cantrips.join(', ') }}</div>
        <template v-for="(list, r) in e.spells.ranks" :key="r"><div class="text-overline text-primary q-mt-sm">Rank {{ r }} · {{ e.spells.slots[r] }} slots</div><div>{{ list.join(', ') }}</div></template>
        <div class="text-caption text-grey-6 q-mt-sm">Illustrative list; the real one comes from the character's spell picks.</div>
      </q-tab-panel>
      <q-tab-panel name="Feats" class="q-pa-sm">
        <q-banner v-if="todos.length" dense rounded class="bg-warning text-black q-mb-sm">You have {{ todos.length }} unselected choices up to this level in your plan.</q-banner>
        <q-list dense separator><q-item v-for="f in e.featList" :key="f.slot.id" clickable @click="state.picking = f.slot.id"><q-item-section>{{ f.name || '— not selected —' }}</q-item-section>
          <q-item-section v-if="STATUS_TEXT[slotStatus(f.slot)] && slotStatus(f.slot) !== 'todo'" side><q-chip dense color="warning" text-color="black" icon="warning">{{ STATUS_TEXT[slotStatus(f.slot)] }}</q-chip></q-item-section>
          <q-item-section side><q-chip dense outline>L{{ f.level }} {{ f.cat.replace('-', ' ') }}</q-chip></q-item-section></q-item></q-list>
      </q-tab-panel>
      <q-tab-panel name="Actions" class="q-pa-sm">
        <div class="text-overline text-primary">From feats</div><q-list dense><q-item v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id"><q-item-section>{{ f.name }}</q-item-section><q-item-section side><q-chip dense outline>{{ f.act === 'R' ? 'Reaction' : '1 action' }}</q-chip></q-item-section></q-item></q-list>
        <div class="text-overline text-primary q-mt-sm">Basic</div><div class="text-grey-5">{{ e.basic.join(' · ') }}</div>
      </q-tab-panel>
      <q-tab-panel name="Details" class="q-pa-sm"><ReviewPanel /></q-tab-panel>
    </q-tab-panels>
  </div>
</template>
