<script setup>
// PROTOTYPE (#664). The feat / pick picker over the full-size catalogue (about 3,000 entries): search, a filter bar,
// ineligible entries greyed with their reason on the row, prerequisites with one-click repairs in the detail pane,
// "Needed by" (later picks that lean on this one), virtual scrolling, keyboard (arrows, Enter, / for search).
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { state } from '../editor-prototype/store.js'
import { lv, candidates, requestChange, clearPick, ackPick, analysis, valNow, statusOf } from './build.js'
import { BY_NAME } from './catalog.js'

const sl = computed(() => state.slots.find((s) => s.id === state.picking))
const isFeat = computed(() => sl.value?.kind === 'feat')
const t0 = performance.now()
const all = candidates(sl.value) // once per open: eligibility at the slot's level
const buildMs = Math.round(performance.now() - t0)
const tab = ref('slot'); const q = ref(''); const hideBad = ref(false); const showHigh = ref(false)
const traits = ref([]); const srcs = ref([]); const sort = ref('level'); const lvl = ref({ min: 1, max: sl.value?.level || 1 })
const staged = ref(valNow(sl.value) || null)
const TRAIT_OPTS = [...new Set(all.flatMap((e) => e.traits))].sort()
const traitOpts = ref(TRAIT_OPTS)
const filterTraits = (val, update) => update(() => { traitOpts.value = TRAIT_OPTS.filter((t) => t.toLowerCase().includes(val.toLowerCase())) })
const ORDER = { ok: 0, unchecked: 1, unmet: 2, taken: 3, high: 4, other: 5 }
const res = computed(() => {
  const t = performance.now()
  const needle = q.value.trim().toLowerCase()
  const out = all.filter((e) => {
    if (tab.value === 'slot' && e.status === 'other') return false
    if (!showHigh.value && e.status === 'high') return false
    if (hideBad.value && !['ok', 'unchecked'].includes(e.status)) return false
    if (isFeat.value && (e.lvl < lvl.value.min || e.lvl > (showHigh.value ? 20 : lvl.value.max))) return false
    if (traits.value.length && !traits.value.every((x) => e.traits.includes(x))) return false
    if (srcs.value.length && !srcs.value.includes(e.src)) return false
    if (needle && !(e.name.toLowerCase().includes(needle) || e.traits.some((x) => x.toLowerCase() === needle) || (e.fx || '').toLowerCase().includes(needle))) return false
    return true
  })
  out.sort((a, b) => (ORDER[a.status] - ORDER[b.status]) || (sort.value === 'name' ? a.name.localeCompare(b.name) : sort.value === 'level' ? b.lvl - a.lvl || a.name.localeCompare(b.name) : a.lvl - b.lvl || a.name.localeCompare(b.name)))
  return { list: out, ms: Math.round((performance.now() - t) * 10) / 10 }
})
const rows = computed(() => res.value.list)
const filterMs = computed(() => res.value.ms)
const inSlot = computed(() => all.filter((e) => e.status !== 'other').length)
const cur = computed(() => all.find((e) => e.name === staged.value))
// Later picks (taken or planned) whose prerequisites name this entry: what breaks if you take something else.
const neededBy = computed(() => (cur.value ? state.slots.filter((s) => s.kind === 'feat' && s.level > sl.value.level && BY_NAME[valNow(s)]?.pre.some((p) => p.feat === cur.value.name)) : []))
const mine = computed(() => analysis.value[sl.value?.id])
// The next open slot up to the current level, for "Accept and next" (creation and catch-up).
const nextOpen = computed(() => state.slots.find((s) => s.id !== sl.value?.id && s.level <= Math.max(state.level, sl.value?.level || 1) && statusOf(s) === 'todo'))
const BADGE = { unmet: ['warning', 'black', 'prereq'], unchecked: ['grey-8', 'white', 'check'], taken: ['grey-8', 'white', 'taken'], high: ['grey-8', 'white', 'too high'], other: ['grey-8', 'white', 'other'] }
const vs = ref(null); const search = ref(null)
function move(d) {
  const i = Math.max(0, Math.min(rows.value.length - 1, rows.value.findIndex((r) => r.name === staged.value) + d))
  if (rows.value[i]) { staged.value = rows.value[i].name; vs.value?.scrollTo(i) }
}
function close() { state.picking = null }
function accept(next = false) {
  if (staged.value && staged.value !== valNow(sl.value)) requestChange(sl.value, staged.value)
  const n = next ? nextOpen.value : null
  close()
  if (n) nextTick(() => { state.picking = n.id })
}
function fix(f) { close(); f.run() }
function onKey(e) {
  if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); search.value?.focus(); return }
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter' && staged.value) { e.preventDefault(); accept(e.shiftKey) }
}
onMounted(() => { window.addEventListener('keydown', onKey); const i = rows.value.findIndex((r) => r.name === staged.value); if (i > 0) nextTick(() => vs.value?.scrollTo(i, 'center')) }); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const statusColor = (c) => (c.ok === true ? 'positive' : c.ok === false ? 'warning' : 'grey-5')
const statusIcon = (c) => (c.ok === true ? 'check_circle' : c.ok === false ? 'warning' : 'help')
</script>
<template>
  <q-dialog :model-value="true" @hide="close">
    <q-card v-if="sl" style="width:1100px;max-width:96vw;height:760px;max-height:92vh" class="column no-wrap">
      <q-card-section class="row items-center q-pb-xs no-wrap">
        <div class="col"><div class="text-h6">Level {{ sl.level }} · {{ sl.label }}</div>
          <div class="text-caption text-grey-5">Now: {{ valNow(sl) || 'not selected' }}<template v-if="lv.guide"> · part of the {{ lv.guide.creating ? 'new character' : 'level-up to ' + lv.guide.to }}</template></div></div>
        <q-btn flat round dense icon="close" v-close-popup />
      </q-card-section>
      <div class="row items-center q-px-md q-gutter-sm no-wrap">
        <q-tabs v-if="isFeat" v-model="tab" dense no-caps align="left" active-color="primary" class="col-auto">
          <q-tab name="slot" :label="sl.label + 's (' + inSlot.toLocaleString() + ')'" /><q-tab name="all" :label="'All feats (' + all.length.toLocaleString() + ')'" />
        </q-tabs>
        <q-space />
        <q-input ref="search" v-model="q" dense outlined clearable autofocus placeholder="Search names, traits, text  ( / )" style="width:340px"><template #prepend><q-icon name="search" /></template></q-input>
      </div>
      <div v-if="isFeat" class="row items-center q-px-md q-pt-sm q-gutter-sm">
        <q-toggle v-model="hideBad" dense label="Hide ineligible" />
        <q-toggle v-model="showHigh" dense label="Show higher-level" />
        <div class="row items-center no-wrap" style="width:220px"><span class="text-caption text-grey-5 q-mr-sm">Level</span><q-range v-model="lvl" :min="1" :max="sl.level" :step="1" label snap dense class="col" :disable="sl.level === 1" /></div>
        <q-select v-model="traits" :options="traitOpts" multiple use-chips use-input dense outlined options-dense label="Traits" style="min-width:180px;max-width:320px" @filter="filterTraits" />
        <q-select v-model="srcs" :options="['PC1', 'PC2', 'GMC']" multiple dense outlined options-dense label="Book" style="width:110px" />
        <q-btn-toggle v-model="sort" dense no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'Level ↓', value: 'level' }, { label: 'Level ↑', value: 'levelUp' }, { label: 'A–Z', value: 'name' }]" />
      </div>
      <div class="q-px-md q-py-xs text-caption text-grey-6">{{ rows.length.toLocaleString() }} shown · eligibility for {{ all.length.toLocaleString() }} entries worked out in {{ buildMs }} ms, filtered in {{ filterMs }} ms · ↑ ↓ to move, Enter to accept, Shift+Enter accept and next</div>
      <q-separator />
      <div class="row col no-wrap" style="min-height:0">
        <div class="col-6" style="height:100%">
          <q-virtual-scroll ref="vs" :items="rows" virtual-scroll-item-size="52" style="height:100%" v-slot="{ item }">
            <q-item :key="item.id || item.name" clickable dense :active="staged === item.name" active-class="bg-primary text-white" style="min-height:52px" @click="staged = item.name" @dblclick="staged = item.name; accept()">
              <q-item-section :class="['ok', 'unchecked'].includes(item.status) || staged === item.name ? '' : 'text-grey-6'">
                <q-item-label>{{ item.name }}</q-item-label>
                <q-item-label caption :class="staged === item.name ? 'text-white' : item.status === 'unmet' ? 'text-warning' : 'text-grey-6'" lines="1">{{ item.why || item.traits.slice(0, 4).join(' · ') }}</q-item-label>
              </q-item-section>
              <q-item-section side class="row no-wrap items-center q-gutter-xs">
                <q-badge v-if="BADGE[item.status]" :color="BADGE[item.status][0]" :text-color="BADGE[item.status][1]" :label="BADGE[item.status][2]" />
                <q-badge v-if="isFeat" color="blue-grey-8" :label="item.lvl" />
              </q-item-section>
            </q-item>
          </q-virtual-scroll>
        </div>
        <q-separator vertical />
        <q-scroll-area class="col-6" style="height:100%"><div class="q-pa-md">
          <template v-if="cur">
            <div class="row items-baseline"><div class="text-h6 col">{{ cur.name }}</div><div v-if="isFeat" class="text-grey-5">Feat {{ cur.lvl }} · {{ cur.src }}</div></div>
            <div class="q-my-xs"><q-chip v-for="t in cur.traits" :key="t" dense outline size="sm">{{ t }}</q-chip></div>
            <div class="text-grey-4 q-mb-md">{{ cur.fx }}</div>
            <q-banner v-if="['other', 'high', 'taken'].includes(cur.status)" dense rounded class="bg-grey-9 q-mb-sm"><template #avatar><q-icon name="info" /></template>{{ cur.why }}. You can still take it; it will be flagged.</q-banner>
            <template v-if="cur.checks?.length">
              <div class="cc-label">Prerequisites at level {{ sl.level }}</div>
              <div v-for="(c, i) in cur.checks" :key="i" class="q-mb-sm">
                <div class="row no-wrap items-start"><q-icon :name="statusIcon(c)" :color="statusColor(c)" size="18px" class="q-mr-sm q-mt-xs" /><div><b>{{ c.text }}</b> <span class="text-grey-5">· {{ c.why }}</span></div></div>
                <div v-if="c.fixes?.length" class="q-ml-lg q-mt-xs row q-gutter-xs"><q-btn v-for="f in c.fixes" :key="f.label" dense outline no-caps size="sm" :color="f.danger ? 'negative' : 'primary'" :icon="f.danger ? 'delete' : 'build'" :label="f.label" @click="fix(f)" /></div>
              </div>
            </template>
            <template v-if="neededBy.length">
              <div class="cc-label q-mt-md">Needed by</div>
              <div v-for="s in neededBy" :key="s.id" class="text-grey-4">{{ valNow(s) }} <span class="text-grey-6">· {{ s.label }} (L{{ s.level }}{{ s.level > state.level ? ', planned' : '' }})</span></div>
            </template>
            <template v-if="valNow(sl) && staged !== valNow(sl)">
              <div class="cc-label q-mt-md">Replacing {{ valNow(sl) }}</div>
              <div class="text-caption text-grey-5">Later picks that need {{ valNow(sl) }} will be flagged.</div>
            </template>
          </template>
          <div v-else class="text-grey-6">Select an entry to see its details.</div>
          <template v-if="mine?.problems?.length && staged === valNow(sl)">
            <q-separator class="q-my-md" />
            <div class="cc-label text-warning">Problems with the current pick</div>
            <div v-for="(p, i) in mine.problems" :key="'m' + i" class="q-mb-sm"><b>{{ p.text }}</b> <span class="text-grey-5">· {{ p.why }}</span>
              <div v-if="p.fixes?.length" class="q-mt-xs row q-gutter-xs"><q-btn v-for="f in p.fixes" :key="f.label" dense outline no-caps size="sm" :color="f.danger ? 'negative' : 'primary'" :icon="f.danger ? 'delete' : 'build'" :label="f.label" @click="fix(f)" /></div></div>
          </template>
        </div></q-scroll-area>
      </div>
      <q-separator />
      <q-card-actions>
        <q-btn color="primary" no-caps label="Accept" :disable="!staged" @click="accept()" />
        <q-btn v-if="nextOpen && (lv.autoNext || !valNow(sl))" color="primary" outline no-caps :label="'Accept and next: ' + nextOpen.label + (nextOpen.level > 1 ? ' (L' + nextOpen.level + ')' : '')" :disable="!staged" @click="accept(true)" />
        <q-btn flat no-caps label="Cancel" v-close-popup />
        <q-btn v-if="valNow(sl)" flat no-caps label="Clear" @click="clearPick(sl); close()" />
        <q-space />
        <q-btn v-if="mine?.problems?.length && ['unmet', 'unchecked'].includes(mine.status) && staged === valNow(sl)" outline no-caps color="warning" label="Keep it (acknowledge)" @click="ackPick(sl); close()" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
