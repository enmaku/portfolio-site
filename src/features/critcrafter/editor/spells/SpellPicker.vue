<script setup>
// (#662): spell picker, same pattern as the feat picker (list left with greyed ineligible entries + reason, detail right, Accept/Cancel).
import { ref, computed, watch } from 'vue'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
import { view } from '../store/index.js'
import { rulesText } from '../store/rulesText.js'
import { sp, byKey, catalog, acceptPick, eligible, rl, spellInfo, slotCount, preparedCount, isKnown, noSlotsYet, NO_SLOTS_HINT } from './spells.js'
const textOf = (name) => (view.value && rulesText(view.value, { category: 'spell', name })?.text) || ''
const search = ref(null); const list = ref(null)
const pick = computed(() => sp.pickFor)
// #668: `draft` lets another dialog (Attach spells on an item) use this picker: { name, tradition, slots, adj, onPick(name, idx) }.
const c = computed(() => pick.value.draft || byKey(pick.value.key))
const q = ref(''); const staged = ref(null); const offList = ref(false); const showHigher = ref(false); const showBad = ref(false)
const offTradition = (s) => s.why.some((w) => w.startsWith('Not on the'))
const isHigher = (s) => s.why.some((w) => w.includes('above your highest slot rank'))
const meta = (r) => [r.s, r.t.join(', ')].filter(Boolean).join(' · ')
const wrongKind = (s) => s.why.some((w) => w === 'A cantrip' || w === 'Not a cantrip')
// Spontaneous casters learn a spell at a chosen rank (its base or higher); a non-signature spell casts only at the ranks it is known at.
const askRank = computed(() => pick.value.rank == null && (pick.value.list === 'rep' || (pick.value.list === 'daily' && cur.value?.r > 0)))
const learnRank = ref(null)
const rankOptions = computed(() => { if (!cur.value) return []; const top = Math.max(cur.value.r, ...Object.keys(c.value.slots).map(Number), ...Object.keys(c.value.adj).map(Number)); return Array.from({ length: top - cur.value.r + 1 }, (_, k) => cur.value.r + k) })
watch(staged, () => { learnRank.value = cur.value?.r ?? null })
// Heighten / prepare again pick from the caster's own spellbook, not the catalogue.
const fromBook = computed(() => ['heighten', 'again'].includes(pick.value.list))
const bookRows = computed(() => c.value.book.map(spellInfo).filter(Boolean).filter((s) => (pick.value.list === 'heighten' ? s.r > 0 && s.r < pick.value.rank : s.r === pick.value.rank) && s.n.toLowerCase().includes(q.value.toLowerCase())).map((s) => ({ ...s, why: [] })).sort((a, b) => b.r - a.r || a.n.localeCompare(b.n)))
const full = computed(() => fromBook.value && preparedCount(c.value, pick.value.rank) >= slotCount(c.value, pick.value.rank))
const noSlots = computed(() => noSlotsYet(c.value, pick.value.list, pick.value.rank))
const rows = computed(() => {
  if (noSlots.value) return []
  const out = fromBook.value ? bookRows.value : catalog().filter((s) => s.s !== 'focus' && s.n.toLowerCase().includes(q.value.toLowerCase())).map((s) => ({ ...s, why: eligible(c.value, pick.value.list, pick.value.rank, s.n) }))
  return out.filter((s) => (pick.value.list === 'daily' || !wrongKind(s)) && (offList.value || !offTradition(s)) && (showHigher.value || !isHigher(s)) && (showBad.value || !s.why.some((w) => !w.startsWith('Not on the') && !w.includes('above your highest slot rank')))).sort((a, b) => a.r - b.r || a.n.localeCompare(b.n))
})
const cur = computed(() => rows.value.find((r) => r.n === staged.value) || catalog().find((r) => r.n === staged.value))
// A repertoire holds a spell once at each rank.
const known = computed(() => !!cur.value && pick.value.list !== 'daily' && isKnown(c.value, pick.value.list === 'cantrips' ? 0 : askRank.value ? learnRank.value : pick.value.rank, cur.value.n))
const canAccept = computed(() => !!staged.value && !known.value)
const title = computed(() => ({ cantrips: 'Cantrip', book: c.value.fromList ? 'Add a spell to prepare from' : 'Add to spellbook', prep: `Prepare in a rank ${pick.value.rank} slot`, daily: 'Spell for today', rep: pick.value.rank == null ? 'Add to repertoire' : `Repertoire, rank ${pick.value.rank}`, item: 'Add a spell', heighten: `Heighten into a rank ${pick.value.rank} slot`, again: `Prepare again in a rank ${pick.value.rank} slot` })[pick.value.list])
function take() { acceptPick({ staged: staged.value, known: known.value, pick: pick.value, rank: askRank.value ? learnRank.value : undefined }) }
usePickerKeys({ search, list, accept: take })
</script>
<template>
  <q-dialog :aria-label="title" :model-value="true" @hide="sp.pickFor = null">
    <q-card style="width:900px;max-width:94vw;height:560px;max-height:90vh" class="column no-wrap">
      <q-card-section class="row items-center q-pb-none"><div class="text-h6 col">{{ c.name }} · {{ title }}</div><q-btn flat round dense icon="close" aria-label="Close" v-close-popup /></q-card-section>
      <div class="q-px-md"><q-input ref="search" v-model="q" dense outlined clearable placeholder="Search spells" aria-label="Search spells"><template #prepend><q-icon name="search" /></template></q-input></div>
      <!-- Filter bar: one row of filters under the search; expected to grow into a button bar. -->
      <div v-if="!noSlots" class="row items-center q-px-md q-pt-xs q-gutter-x-md cc-filter-bar" style="min-height:36px"><template v-if="!fromBook"><q-toggle v-model="showBad" dense label="Show ineligible" /><q-toggle v-model="offList" dense label="Show off-list spells" /><q-toggle v-if="pick.list !== 'item' && pick.list !== 'cantrips'" v-model="showHigher" dense label="Show higher-rank spells" /></template><span v-else class="text-caption" :class="full ? 'text-warning' : 'text-grey-5'">{{ preparedCount(c, pick.rank) }}/{{ slotCount(c, pick.rank) }} rank {{ pick.rank }} slots prepared{{ full ? ': all full, allowed and flagged' : '' }}</span></div>
      <q-separator class="q-mt-sm" />
      <q-banner v-if="noSlots" dense rounded class="bg-grey-9 text-grey-4 q-ma-md"><template #avatar><q-icon name="info" /></template>{{ NO_SLOTS_HINT }}</q-banner>
      <div v-else class="col row no-wrap" style="min-height:0">
        <q-scroll-area class="col-6"><q-list ref="list" v-roving dense separator role="listbox" aria-label="Spells"><q-item v-for="r in rows" :key="r.n" clickable role="option" :aria-selected="staged === r.n" :active="staged === r.n" active-class="bg-grey-9" @click="staged = r.n" :style="r.why.length ? 'opacity:.55' : ''">
          <q-item-section>{{ r.n }}<q-item-label caption>{{ pick.list === 'heighten' ? 'from ' + rl(r.r).toLowerCase() : rl(r.r) }} · {{ meta(r) }}</q-item-label></q-item-section>
          <q-item-section v-if="r.why.length" side><q-chip dense color="warning" text-color="black" icon="warning">{{ r.why[0] }}</q-chip></q-item-section></q-item></q-list></q-scroll-area>
        <q-separator vertical />
        <div class="col-6 q-pa-md"><template v-if="cur"><div class="text-h6">{{ cur.n }}</div><div class="text-grey-5">{{ rl(cur.r) }} · {{ meta(cur) }}</div>
          <div v-if="askRank" class="q-mt-md">
            <q-select v-model="learnRank" dense outlined emit-value map-options label="Learn at rank" style="max-width:200px" :options="rankOptions.map((r) => ({ label: r === cur.r ? `Rank ${r} (base)` : `Rank ${r} (heightened)`, value: r }))" />
            <div class="text-caption text-grey-5 q-mt-xs">{{ learnRank > cur.r ? `Known heightened at rank ${learnRank}: cast from rank ${learnRank} slots only, and it takes a rank ${learnRank} repertoire spot.` : `Its base rank. To cast it higher, learn it again at that rank or make it a signature spell.` }}</div></div>
          <q-banner v-if="known" dense rounded class="bg-grey-9 q-mt-md">Already in your repertoire{{ cur.r ? ` at rank ${learnRank}` : '' }}.</q-banner>
          <q-banner v-if="eligible(c, pick.list, pick.rank, cur.n).length" dense rounded class="bg-warning text-black q-mt-md">{{ eligible(c, pick.list, pick.rank, cur.n).join('. ') }}. Allowed; flagged on the caster until you acknowledge it.</q-banner>
          <div class="q-mt-md" style="white-space:pre-line">{{ textOf(cur.n) }}</div></template>
          <div v-else class="text-grey-6">Choose a spell.</div></div>
      </div>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps label="Accept" :disable="!canAccept" @click="take" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
