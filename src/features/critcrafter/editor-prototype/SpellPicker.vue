<script setup>
// PROTOTYPE (#662): spell picker, same pattern as the feat picker (list left with greyed ineligible entries + reason, detail right, Accept/Cancel).
import { ref, computed } from 'vue'
import { sp, byKey, CATALOG, setSpell, eligible, rl } from './spells.js'
const pick = computed(() => sp.pickFor)
const c = computed(() => byKey(pick.value.key))
const q = ref(''); const staged = ref(null); const showAll = ref(false)
const rows = computed(() => CATALOG.filter((s) => s.s !== 'focus' && s.n.toLowerCase().includes(q.value.toLowerCase())).map((s) => ({ ...s, why: eligible(c.value, pick.value.list, pick.value.rank, s.n) }))
  .filter((s) => showAll.value || !s.why.length || s.why.every((w) => !w.startsWith('A cantrip') && !w.startsWith('Not a cantrip') && !w.startsWith('Rank')) ).sort((a, b) => a.r - b.r || a.n.localeCompare(b.n)))
const cur = computed(() => rows.value.find((r) => r.n === staged.value) || CATALOG.find((r) => r.n === staged.value))
const title = computed(() => ({ cantrips: 'Cantrip', book: 'Add to spellbook', prep: `Prepare in a rank ${pick.value.rank} slot`, rep: `Repertoire, rank ${pick.value.rank}` })[pick.value.list])
function accept() { if (staged.value) setSpell(pick.value, staged.value); sp.pickFor = null }
</script>
<template>
  <q-dialog :model-value="true" @hide="sp.pickFor = null">
    <q-card style="width:900px;max-width:94vw;height:560px;max-height:90vh" class="column no-wrap">
      <q-card-section class="row items-center q-pb-none"><div class="text-h6 col">{{ c.name }} · {{ title }}</div><q-btn flat round dense icon="close" v-close-popup /></q-card-section>
      <div class="row items-center q-px-md q-gutter-sm"><q-input v-model="q" dense outlined clearable placeholder="Search spells" class="col"><template #prepend><q-icon name="search" /></template></q-input>
        <q-toggle v-model="showAll" dense label="Show every rank" /></div>
      <q-separator class="q-mt-sm" />
      <div class="col row no-wrap" style="min-height:0">
        <q-scroll-area class="col-6"><q-list dense separator><q-item v-for="r in rows" :key="r.n" clickable :active="staged === r.n" active-class="bg-grey-9" @click="staged = r.n" :style="r.why.length ? 'opacity:.55' : ''">
          <q-item-section>{{ r.n }}<q-item-label caption>{{ rl(r.r) }} · {{ r.s }} · {{ r.t.join(', ') }}</q-item-label></q-item-section>
          <q-item-section v-if="r.why.length" side><q-chip dense color="warning" text-color="black" icon="warning">{{ r.why[0] }}</q-chip></q-item-section></q-item></q-list></q-scroll-area>
        <q-separator vertical />
        <div class="col-6 q-pa-md"><template v-if="cur"><div class="text-h6">{{ cur.n }}</div><div class="text-grey-5">{{ rl(cur.r) }} · {{ cur.s }} · {{ cur.t.join(', ') }}</div>
          <q-banner v-if="eligible(c, pick.list, pick.rank, cur.n).length" dense rounded class="bg-warning text-black q-mt-md">{{ eligible(c, pick.list, pick.rank, cur.n).join('. ') }}. Allowed; flagged on the caster until you acknowledge it.</q-banner>
          <div class="text-caption text-grey-6 q-mt-md">Spell text comes from the rules bundle (Foundry entry, ORC-tagged); prototype shows a placeholder.</div></template>
          <div v-else class="text-grey-6">Choose a spell.</div></div>
      </div>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps label="Accept" :disable="!staged" @click="accept" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
