<script setup>
// The tabbed reference panel: Weapons, Defense, Gear, Spells, Feats, Actions, Details. This is what you use at the table.
import { ref } from 'vue'
import { state, engine, fmt, todos, issues, slotStatus, STATUS_TEXT } from './store.js'
import ReviewPanel from './ReviewPanel.vue'
const props = defineProps({ tabs: { type: Array, default: () => ['Weapons', 'Defense', 'Gear', 'Spells', 'Feats', 'Actions', 'Details'] } })
const tab = ref(props.tabs[0])
const e = engine
</script>
<template>
  <div class="row" style="flex-direction:column;align-items:stretch;gap:8px;height:100%">
    <div class="tabs"><button v-for="t in tabs" :key="t" class="tab" :class="{ on: tab === t }" @click="tab = t">{{ t }}<span v-if="t === 'Feats' && (todos.length || issues.length)" class="badge">{{ todos.length + issues.length }}</span><span v-if="t === 'Details' && state.diffs.length" class="badge">{{ state.diffs.length }}</span></button></div>
    <div class="scroll grow">
      <template v-if="tab === 'Weapons'">
        <div v-for="w in e.weapons" :key="w.name" class="panel" style="margin-bottom:8px"><div class="row"><b class="grow">{{ w.name }}</b><span class="chip acc">Strike {{ fmt(w.atk) }}</span></div><div>Damage {{ w.dmg }}</div><div class="dim">{{ w.traits.join(', ') }}</div></div>
        <div class="dim">Simple weapons: trained. Unarmed attacks: trained.</div>
      </template>
      <template v-else-if="tab === 'Defense'">
        <div class="panel"><b>Unarmored</b> (trained)<div class="dim">Base 10 · Item +0 · Dex {{ fmt(e.mods.Dex) }} · Proficiency +{{ 2 + e.L }}</div></div>
        <div class="panel" style="margin-top:8px">No shield</div>
      </template>
      <template v-else-if="tab === 'Gear'">
        <div v-for="g in e.gear" :key="g[0]" class="srow"><span class="grow">{{ g[0] }}</span><span class="dim">x{{ g[1] }}</span><span class="chip">Bulk {{ g[2] }}</span></div>
      </template>
      <template v-else-if="tab === 'Spells'">
        <div class="panel"><b>Arcane prepared</b> · DC {{ e.byKey.spelldc.value }} · attack {{ fmt(e.byKey.spellatk.value) }}</div>
        <h3 style="margin-top:10px">Cantrips</h3><div>{{ e.spells.cantrips.join(', ') }}</div>
        <template v-for="(list, r) in e.spells.ranks" :key="r"><h3 style="margin-top:10px">Rank {{ r }} · {{ e.spells.slots[r] }} slots</h3><div>{{ list.join(', ') }}</div></template>
        <div class="dim" style="margin-top:8px">Illustrative list; the real one comes from the character's spell picks.</div>
      </template>
      <template v-else-if="tab === 'Feats'">
        <div v-if="todos.length" class="panel warnt" style="margin-bottom:8px">You have {{ todos.length }} unselected choices up to this level in your plan.</div>
        <div v-for="f in e.featList" :key="f.slot.id" class="srow" @click="state.picking = f.slot.id"><span class="grow">{{ f.name || '— not selected —' }}</span>
          <span v-if="STATUS_TEXT[slotStatus(f.slot)] && slotStatus(f.slot) !== 'todo'" class="chip warn">{{ STATUS_TEXT[slotStatus(f.slot)] }}</span><span class="chip">L{{ f.level }} {{ f.cat.replace('-', ' ') }}</span></div>
      </template>
      <template v-else-if="tab === 'Actions'">
        <h3>From feats</h3><div v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id" class="srow"><span class="grow">{{ f.name }}</span><span class="chip">{{ f.act === 'R' ? 'Reaction' : '1 action' }}</span></div>
        <h3 style="margin-top:10px">Basic</h3><div class="dim">{{ e.basic.join(' · ') }}</div>
      </template>
      <template v-else><ReviewPanel /></template>
    </div>
  </div>
</template>
