<script setup>
// Variant B, "Full sheet": everything a player reads at the table on one screen, no tabs, like the paper sheet.
// Planning is a slide-over drawer you open when you want it; any item on the sheet is clickable to change it.
import { ref } from 'vue'
import TopBar from './TopBar.vue'
import SheetBits from './SheetBits.vue'
import PlanList from './PlanList.vue'
import RefTabs from './RefTabs.vue'
import { state, engine, fmt, slotStatus, STATUS_TEXT } from './store.js'
const plan = ref(false)
const e = engine
</script>
<template>
  <div style="display:contents">
    <TopBar plan-toggle @plan="plan = !plan" />
    <div class="main">
      <div class="scroll grow" style="padding:10px;display:grid;grid-template-columns:420px 1fr 1fr;gap:10px;align-content:start;min-width:0">
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="panel"><SheetBits part="header" /></div>
          <div class="panel"><SheetBits part="vitals" /></div>
          <div class="panel"><h3>Skills</h3><SheetBits part="skills" /></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="panel"><h3>Strikes</h3><div v-for="w in e.weapons" :key="w.name" style="margin-bottom:6px"><div class="row"><b class="grow">{{ w.name }}</b><span class="chip acc">{{ fmt(w.atk) }}</span><span>{{ w.dmg }}</span></div><div class="dim" style="font-size:12px">{{ w.traits.join(', ') }}</div></div></div>
          <div class="panel"><h3>Spells · DC {{ e.byKey.spelldc.value }} · attack {{ fmt(e.byKey.spellatk.value) }}</h3><div class="dim">Cantrips</div><div>{{ e.spells.cantrips.join(', ') }}</div>
            <div v-for="(l, r) in e.spells.ranks" :key="r" style="margin-top:6px"><span class="dim">Rank {{ r }} ({{ e.spells.slots[r] }})</span> {{ l.join(', ') }}</div></div>
          <div class="panel"><h3>Actions</h3><div v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id" class="srow"><span class="grow">{{ f.name }}</span><span class="chip">{{ f.act === 'R' ? 'Reaction' : '1 action' }}</span></div><div class="dim" style="margin-top:6px">{{ e.basic.join(' · ') }}</div></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="panel"><h3>Feats</h3><div v-for="f in e.featList" :key="f.slot.id" class="srow" @click="state.picking = f.slot.id"><span class="grow">{{ f.name || '— not selected —' }}</span><span v-if="slotStatus(f.slot) !== 'ok' && STATUS_TEXT[slotStatus(f.slot)] && slotStatus(f.slot) !== 'todo'" class="chip warn">⚠</span><span class="dim" style="font-size:11px">L{{ f.level }}</span></div></div>
          <div class="panel"><h3>Gear</h3><div v-for="g in e.gear" :key="g[0]" class="srow"><span class="grow">{{ g[0] }}</span><span class="dim">x{{ g[1] }}</span></div></div>
          <div class="panel" style="height:260px"><RefTabs :tabs="['Details']" /></div>
        </div>
      </div>
      <div v-if="plan" class="scroll" style="width:290px;padding:8px;border-left:2px solid var(--acc);flex:none;background:var(--panel)"><div class="row"><h3 class="grow">Plan</h3><button class="ghost" @click="plan = false">✕</button></div><PlanList /></div>
    </div>
  </div>
</template>
