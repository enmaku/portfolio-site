<script setup>
// #668: the item picker over the full-size catalogue (about 3,600 entries), the feat picker's pattern (#664):
// tabs per category with counts, one search per tab, Show ineligible and Show higher-level (both off), sort, virtual
// scrolling, a detail pane, arrows / Enter / Shift+Enter / "/". The footer says how the item arrives: bought (coins go
// down) or added free (loot, gifts), how many, and where it goes.
import { ref, computed, nextTick, onMounted } from 'vue'
import { state } from '../store/index.js'
import { CATALOG, CATS, money } from './gearData.js'
import BulkVal from './BulkVal.vue'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { gs, addItem, coinsCp, containers } from './gear.js'

const tab = ref(gs.picker?.cat || 'All')
const queries = ref({})
const q = computed({ get: () => queries.value[tab.value] || '', set: (v) => (queries.value[tab.value] = v || '') })
const showBad = ref(false); const showHigh = ref(false); const sort = ref('level')
const mode = ref(gs.picker?.mode || 'buy')
const left = () => coinsCp()
const qty = ref(1)
const into = ref(gs.picker?.into ?? null)
const staged = ref(null)
// Status per entry, worked out once per open (level and coins don't change while it is open, except by buying here).
const statusOf = (e) => {
  if (e.lvl > state.level) return { s: 'high', why: `Item ${e.lvl}, above your level` }
  if (e.rarity !== 'common') return { s: 'access', why: `${e.rarity[0].toUpperCase() + e.rarity.slice(1)}: needs access from your GM` }
  if (mode.value === 'buy' && e.price > left()) return { s: 'poor', why: `Costs ${money(e.price)}; you have ${money(left())}` }
  return { s: 'ok', why: '' }
}
const counts = computed(() => Object.fromEntries(['All', ...CATS].map((c) => [c, c === 'All' ? CATALOG.length : CATALOG.filter((e) => e.cat === c).length])))
const rows = computed(() => {
  const needle = q.value.trim().toLowerCase()
  const out = []
  for (const e of CATALOG) {
    if (tab.value !== 'All' && e.cat !== tab.value) continue
    const st = statusOf(e)
    if (st.s === 'high' && !showHigh.value) continue
    if ((st.s === 'access' || st.s === 'poor') && !showBad.value) continue
    if (needle && !(e.name.toLowerCase().includes(needle) || e.traits.some((x) => x === needle) || e.fx.toLowerCase().includes(needle))) continue
    out.push({ ...e, st })
  }
  const S = { level: (a, b) => b.lvl - a.lvl || a.name.localeCompare(b.name), levelUp: (a, b) => a.lvl - b.lvl || a.name.localeCompare(b.name), name: (a, b) => a.name.localeCompare(b.name), price: (a, b) => a.price - b.price }
  // Hand-written entries first within equal keys, so the demo items are easy to find.
  out.sort((a, b) => S[sort.value](a, b) || (a.generated ? 1 : 0) - (b.generated ? 1 : 0))
  return out
})
const cur = computed(() => rows.value.find((r) => r.id === staged.value) || (staged.value && CATALOG.find((e) => e.id === staged.value)))
const cost = computed(() => (cur.value ? cur.value.price * qty.value : 0))
const BADGE = { high: ['grey-8', 'white', 'higher level'], access: ['deep-purple-4', 'white', 'access'], poor: ['warning', 'black', "can't afford"] }
const destOptions = computed(() => [{ label: 'Carried (loose)', value: null }, ...containers().map((c) => ({ label: 'In ' + c.name, value: c.uid })), { label: 'Not carried (stash)', value: 'stash' }])
const vs = ref(null); const search = ref(null)
function move(d) {
  const i = Math.max(0, Math.min(rows.value.length - 1, rows.value.findIndex((r) => r.id === staged.value) + d))
  if (rows.value[i]) { staged.value = rows.value[i].id; vs.value?.scrollTo(i) }
}
function accept(keepOpen) {
  if (!cur.value) return
  addItem(cur.value.id, { qty: qty.value, buy: mode.value === 'buy', into: into.value })
  if (!keepOpen) gs.picker = null
  qty.value = 1
}
usePickerKeys({ search, list: vs, listbox: { id: 'ep-items', label: () => 'Items' }, move, accept: (more) => accept(more) })
// The list's one Tab stop: the selected row, or the first while none (or a filtered-out one) is selected.
const tabStop = computed(() => (rows.value.some((r) => r.id === staged.value) ? staged.value : rows.value[0]?.id))
onMounted(() => nextTick(() => search.value?.focus()))
</script>
<template>
  <q-dialog aria-label="Add an item" :model-value="true" @hide="gs.picker = null">
    <q-card class="column no-wrap" style="width:1100px;max-width:96vw;height:760px;max-height:92vh">
      <q-card-section class="row items-center q-pb-xs no-wrap">
        <div class="col"><div class="text-h6">Add an item</div><div class="text-caption text-grey-5">Coins: {{ money(coinsCp()) }}</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="gs.picker = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-tabs v-model="tab" dense no-caps align="left" active-color="primary" class="q-px-md" outside-arrows mobile-arrows>
        <q-tab v-for="c in ['All', ...CATS]" :key="c" :name="c" :label="`${c} (${counts[c].toLocaleString()})`" />
      </q-tabs>
      <q-input ref="search" v-model="q" dense outlined clearable placeholder="Search names, traits, text  ( / )" aria-label="Search items" role="combobox" aria-expanded="true" aria-controls="ep-items" :aria-activedescendant="cur ? 'ep-item-' + staged : undefined" class="q-px-md q-pt-sm"><template #prepend><q-icon name="search" /></template></q-input>
      <div class="row items-center q-px-md q-pt-sm q-gutter-sm">
        <q-toggle v-model="showBad" dense label="Show ineligible" />
        <q-toggle v-model="showHigh" dense label="Show higher-level" />
        <q-btn-toggle v-model="sort" role="group" aria-label="Sort" dense no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'Level ↓', value: 'level' }, { label: 'Level ↑', value: 'levelUp' }, { label: 'Price', value: 'price' }, { label: 'A–Z', value: 'name' }]" />
      </div>
      <div class="q-px-md q-py-xs text-caption text-grey-6">{{ rows.length.toLocaleString() }} shown · {{ CATALOG.length.toLocaleString() }} items · ↑ ↓ to move, Enter to add and close, Shift+Enter to add and keep going</div>
      <q-separator />
      <div class="row col no-wrap" style="min-height:0">
        <div class="col-6" style="height:100%">
          <q-virtual-scroll ref="vs" role="none" tabindex="-1" :items="rows" virtual-scroll-item-size="52" style="height:100%" v-slot="{ item }">
            <q-item :id="'ep-item-' + item.id" :key="item.id" clickable role="option" :aria-selected="staged === item.id" :tabindex="tabStop === item.id ? '0' : '-1'" dense :active="staged === item.id" active-class="bg-primary text-white" style="min-height:52px" @click="staged = item.id" @dblclick="staged = item.id; accept(false)">
              <q-item-section :class="item.st.s === 'ok' || staged === item.id ? '' : 'text-grey-6'">
                <q-item-label>{{ item.name }}</q-item-label>
                <q-item-label caption lines="1" :class="staged === item.id ? 'text-white' : item.st.s === 'poor' ? 'text-warning' : 'text-grey-6'">{{ item.st.why || [item.cat, ...item.traits.slice(0, 3)].join(' · ') }}</q-item-label>
              </q-item-section>
              <q-item-section side class="row no-wrap items-center q-gutter-xs">
                <q-badge v-if="BADGE[item.st.s]" :color="BADGE[item.st.s][0]" :text-color="BADGE[item.st.s][1]" :label="BADGE[item.st.s][2]" />
                <span class="text-caption" :class="staged === item.id ? 'text-white' : 'text-grey-5'" style="min-width:64px;text-align:right">{{ money(item.price) }}</span>
                <q-badge color="blue-grey-8" :label="item.lvl" />
              </q-item-section>
            </q-item>
          </q-virtual-scroll>
        </div>
        <q-separator vertical />
        <q-scroll-area class="col-6" style="height:100%"><div class="q-pa-md">
          <template v-if="cur">
            <div class="row items-baseline"><div class="text-h6 col">{{ cur.name }}</div><div class="text-grey-5">Item {{ cur.lvl }} · {{ cur.src }}</div></div>
            <div class="q-my-xs"><q-chip v-if="cur.rarity !== 'common'" dense size="sm" color="deep-purple-4" text-color="white">{{ cur.rarity }}</q-chip><q-chip v-for="t in cur.traits" :key="t" dense outline size="sm">{{ t }}</q-chip></div>
            <div class="row q-gutter-md text-grey-4 q-mb-sm"><span>Price {{ money(cur.price) }}</span><span><BulkVal :v="cur.bulk" /></span><span v-if="cur.usage">Usage: {{ cur.usage }}</span><span v-if="cur.weapon">{{ cur.weapon.hands }} hand{{ cur.weapon.hands > 1 ? 's' : '' }} · 1{{ cur.weapon.die }} {{ cur.weapon.type }}</span><span v-if="cur.armor">AC +{{ cur.armor.ac }} · Dex cap {{ cur.armor.dexCap }}</span><span v-if="cur.shield">AC +{{ cur.shield.ac }} raised · Hardness {{ cur.shield.hardness }}</span></div>
            <div v-if="cur.weapon?.traits.length" class="text-caption text-grey-5 q-mb-sm">{{ cur.weapon.traits.join(', ') }}</div>
            <div class="text-grey-4 q-mb-md">{{ cur.fx }}</div>
            <div v-if="cur.staff || cur.wand" class="text-caption text-grey-5 q-mb-md"><q-icon name="auto_fix_high" class="q-mr-xs" />Spells: {{ (cur.staff || cur.wand).spells.map((x) => x.n).join(', ') }}. Once added, it can be added as a spellcasting source from its item details.</div>
            <q-banner v-if="cur.st && cur.st.s !== 'ok'" dense rounded class="bg-grey-9 q-mb-sm"><template #avatar><q-icon name="info" /></template>{{ cur.st.why }}. You can still add it; it will be flagged.</q-banner>
          </template>
          <div v-else class="text-grey-6">Select an item to see its details.</div>
        </div></q-scroll-area>
      </div>
      <q-separator />
      <q-card-actions class="q-px-md row items-center no-wrap q-gutter-sm">
        <q-btn-toggle v-model="mode" role="group" aria-label="Buy or add free" no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'Buy', value: 'buy' }, { label: 'Add free', value: 'free' }]" />
        <q-input v-model.number="qty" type="number" min="1" dense outlined style="width:80px" label="Qty" />
        <q-select v-model="into" :options="destOptions" emit-value map-options dense outlined style="width:230px" label="Goes" />
        <q-space />
        <span v-if="cur && mode === 'buy'" :class="cost > left() ? 'text-warning' : 'text-grey-4'">{{ money(cost) }}{{ cost > left() ? ' (more than you have)' : '' }}</span>
        <q-btn flat no-caps label="Cancel" @click="gs.picker = null" />
        <q-btn unelevated no-caps color="primary" :disable="!cur" :label="mode === 'buy' ? 'Buy' : 'Add'" @click="accept(false)"><q-tooltip>Shift+Enter adds and keeps the picker open</q-tooltip></q-btn>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
