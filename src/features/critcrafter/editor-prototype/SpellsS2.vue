<script setup>
// PROTOTYPE (#662) S2 "Rank ladder": one grid, rows are ranks, columns are casters. Built for multiclass and archetype characters:
// every slot of every caster is visible at once; click a cell to edit it, tap a box to cast.
import { ref } from 'vue'
import CritcrafterUsageBoxes from '../components/CritcrafterUsageBoxes.vue'
import CasterHead from './CasterHead.vue'
import { sp, slotCount, usedAt, castSlot, cycleFocus, cycleInnate, focusUsed, removeSpell, toggleSignature, rl } from './spells.js'
const sel = ref(null) // { key, rank } the cell open in the editor strip
const cols = () => sp.casters
const RR = [0, 1, 2, 3]
const has = (c, r) => (r === 0 ? c.type !== 'unsupported' : r in c.slots)
const list = (c, r) => (r === 0 ? c.cantrips : c.type === 'prepared' ? c.prep[r] || [] : c.type === 'spontaneous' ? c.rep[r] || [] : r === 1 ? c.readonly : [])
const open = (key, list, rank, idx) => (sp.pickFor = { key, list, rank, idx })
const cell = (c, r) => (sel.value = sel.value?.key === c.key && sel.value.rank === r ? null : { key: c.key, rank: r })
</script>
<template>
  <div>
    <div class="cc-card q-pa-none" style="overflow-x:auto">
      <table class="full-width" style="border-collapse:collapse;min-width:480px">
        <thead><tr><th style="width:70px"></th><th v-for="c in cols()" :key="c.key" class="text-left q-pa-sm" style="vertical-align:top"><CasterHead :c="c" compact /></th></tr></thead>
        <tbody>
          <tr v-for="r in RR" :key="r" style="border-top:1px solid rgba(255,255,255,.1)">
            <td class="q-pa-sm cc-label" style="vertical-align:top">{{ r === 0 ? 'Cantrips' : 'Rank ' + r }}</td>
            <td v-for="c in cols()" :key="c.key" class="q-pa-sm" style="vertical-align:top;cursor:pointer" :style="sel?.key === c.key && sel.rank === r ? 'background:rgba(255,255,255,.07)' : ''" @click="has(c, r) && cell(c, r)">
              <template v-if="has(c, r)">
                <div v-if="r > 0" class="row items-center no-wrap q-mb-xs" @click.stop>
                  <span class="text-caption text-grey-5 col">{{ c.type === 'prepared' ? slotCount(c, r) + ' slots' : c.type === 'spontaneous' ? (c.rep[r] || []).length + '/' + c.repSize[r] + ' known' : slotCount(c, r) + ' slots' }}</span>
                  <CritcrafterUsageBoxes v-if="c.type !== 'prepared'" :used="usedAt(c, r)" :max="slotCount(c, r)" label="slots" @cycle="castSlot(c, r)" /></div>
                <div v-for="(n, i) in c.type === 'prepared' && r > 0 ? Array.from({ length: slotCount(c, r) }, (_, k) => list(c, r)[k] || null) : list(c, r)" :key="i" class="row items-center no-wrap" :class="n ? '' : 'text-warning'">
                  <span class="col" :style="c.type === 'prepared' && sp.used[`${c.key}:${r}:${i}`] ? 'text-decoration:line-through;opacity:.5' : ''">{{ n || '— empty —' }}<q-icon v-if="c.sig?.[r] === n" name="star" size="14px" color="primary" /></span>
                  <q-btn v-if="c.type === 'prepared' && r > 0 && n" dense flat round size="sm" :icon="sp.used[`${c.key}:${r}:${i}`] ? 'check_box' : 'check_box_outline_blank'" @click.stop="castSlot(c, r, i)" /></div>
              </template>
              <span v-else class="text-grey-8">—</span>
            </td>
          </tr>
          <tr style="border-top:1px solid rgba(255,255,255,.1)"><td class="q-pa-sm cc-label" style="vertical-align:top">Focus<div class="text-caption text-grey-6">pool {{ sp.focus.pool }}</div></td>
            <td :colspan="cols().length" class="q-pa-sm"><div class="row items-center no-wrap"><span class="col"><span v-for="s in sp.focus.sources" :key="s.spell" class="q-mr-md">{{ s.spell }} <span class="text-caption text-grey-6">({{ s.from }})</span></span></span>
              <CritcrafterUsageBoxes :used="focusUsed()" :max="sp.focus.pool" label="focus points" @cycle="cycleFocus()" /></div></td></tr>
          <tr style="border-top:1px solid rgba(255,255,255,.1)"><td class="q-pa-sm cc-label" style="vertical-align:top">Innate</td>
            <td :colspan="cols().length" class="q-pa-sm"><div v-for="s in sp.innate" :key="s.spell" class="row items-center no-wrap"><span class="col">{{ s.spell }} <span class="text-caption text-grey-6">{{ rl(s.rank) }} · {{ s.from }}</span></span>
              <CritcrafterUsageBoxes v-if="s.perDay" :used="sp.used['inn:' + s.spell] || 0" :max="s.perDay" label="per day" @cycle="cycleInnate(s)" /><span v-else class="text-grey-6">at will</span></div></td></tr>
        </tbody>
      </table>
    </div>
    <div v-if="sel" class="cc-card q-mt-sm">
      <template v-for="c in [sp.casters.find((x) => x.key === sel.key)]" :key="c.key">
        <div class="row items-center"><b class="col">Editing {{ c.name }} · {{ rl(sel.rank) }}</b><q-btn flat dense icon="close" @click="sel = null" /></div>
        <template v-if="c.type === 'prepared' && sel.rank > 0">
          <div v-for="i in slotCount(c, sel.rank)" :key="i" class="row items-center"><span class="col">Slot {{ i }}: {{ c.prep[sel.rank]?.[i - 1] || 'empty' }}</span><q-btn flat dense no-caps label="Choose" @click="open(c.key, 'prep', sel.rank, i - 1)" /><q-btn flat dense icon="close" @click="removeSpell(c, 'prep', sel.rank, i - 1)" /></div>
        </template>
        <template v-else-if="sel.rank === 0 && c.type !== 'unsupported'">
          <div v-for="(n, i) in c.cantrips" :key="n" class="row items-center"><span class="col">{{ n }}</span><q-btn flat dense icon="close" @click="removeSpell(c, 'cantrips', 0, i)" /></div>
          <q-btn flat dense no-caps color="primary" :label="`+ Cantrip (${c.cantrips.length}/${c.cantripSlots})`" @click="open(c.key, 'cantrips', 0)" />
        </template>
        <template v-else-if="c.type === 'spontaneous'">
          <div v-for="(n, i) in c.rep[sel.rank] || []" :key="n" class="row items-center"><span class="col">{{ n }}</span><q-btn flat dense :icon="c.sig?.[sel.rank] === n ? 'star' : 'star_border'" @click="toggleSignature(c, sel.rank, n)"><q-tooltip>Signature spell</q-tooltip></q-btn><q-btn flat dense icon="close" @click="removeSpell(c, 'rep', sel.rank, i)" /></div>
          <q-btn flat dense no-caps color="primary" :label="`+ Repertoire (${(c.rep[sel.rank] || []).length}/${c.repSize[sel.rank]})`" @click="open(c.key, 'rep', sel.rank)" />
        </template>
        <div v-else class="text-grey-5">Read-only: unsupported caster.</div>
        <div v-if="c.type === 'prepared'" class="q-mt-sm text-caption text-grey-5">Spellbook: {{ c.book.length }} spells. <q-btn flat dense no-caps color="primary" label="+ Add to spellbook" @click="open(c.key, 'book', null)" /></div>
      </template>
    </div>
  </div>
</template>
