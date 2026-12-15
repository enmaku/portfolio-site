<script setup>
// Pathbuilder-style picker: opens over the sheet, list left, details right, Accept / Cancel / Clear.
import { ref, computed } from 'vue'
import { state, ABILS, SKILLS, optionsFor, setPick, setBoosts, clearSlot, ackSlot } from './store.js'
const sl = computed(() => state.slots.find((s) => s.id === state.picking))
const tab = ref('cat'); const q = ref('')
const staged = ref(sl.value?.kind === 'boost' ? [...sl.value.value] : sl.value?.value || null)
const opts = computed(() => (sl.value.kind === 'skill' ? SKILLS.map((n) => ({ name: n, status: 'ok' })) : optionsFor(sl.value, tab.value)).filter((o) => o.name.toLowerCase().includes(q.value.toLowerCase())))
const cur = computed(() => (sl.value.kind === 'boost' ? null : opts.value.find((o) => o.name === staged.value) || optionsFor(sl.value, 'all').find((o) => o.name === staged.value)))
function boost(a) { const i = staged.value.indexOf(a); if (i >= 0) staged.value.splice(i, 1); else if (staged.value.length < sl.value.count) staged.value.push(a) }
function accept() { if (sl.value.kind === 'boost') setBoosts(sl.value, staged.value); else if (staged.value) setPick(sl.value, staged.value) }
</script>
<template>
  <q-dialog :model-value="true" @hide="state.picking = null">
    <q-card v-if="sl" style="width:980px;max-width:94vw;height:640px;max-height:90vh" class="column no-wrap">
      <q-card-section class="row items-center q-pb-none"><div class="text-h6 col">Level {{ sl.level }} · {{ sl.label }}</div><q-btn flat round dense icon="close" v-close-popup /></q-card-section>
      <q-card-section v-if="sl.kind === 'boost'" class="col">
        <div class="text-grey-5 q-mb-sm">Choose {{ sl.count }}. A boost is +2 below 18 and +1 at 18 or higher.</div>
        <div class="row q-gutter-sm items-center">
          <q-btn v-for="a in ABILS" :key="a" :color="staged.includes(a) ? 'primary' : 'grey-9'" no-caps :label="a + (staged.includes(a) && !sl.distinct ? ' x' + staged.filter((v) => v === a).length : '')" @click="boost(a)" />
          <q-btn v-if="!sl.distinct" flat no-caps label="+ Int" @click="staged.length < sl.count && staged.push('Int')" />
          <q-chip outline :label="staged.length + ' / ' + sl.count" />
        </div>
      </q-card-section>
      <template v-else>
        <div class="row items-center q-px-md">
          <q-tabs v-if="sl.kind === 'feat'" v-model="tab" dense align="left" class="col" active-color="primary"><q-tab name="cat" :label="sl.label + 's'" no-caps /><q-tab name="all" label="All feats" no-caps /></q-tabs><div v-else class="col"></div>
          <q-input v-model="q" dense outlined clearable placeholder="Search" style="width:220px"><template #prepend><q-icon name="search" /></template></q-input>
        </div>
        <q-separator />
        <div class="row col no-wrap" style="min-height:0">
          <q-scroll-area class="col-6" style="height:100%"><q-list>
            <q-item v-for="o in opts" :key="o.name" clickable v-ripple :active="staged === o.name" active-class="bg-primary text-white" @click="staged = o.name">
              <q-item-section :class="o.status === 'unmet' ? 'text-grey-6' : ''">{{ o.name }}</q-item-section>
              <q-item-section side class="row no-wrap items-center"><q-badge v-if="o.status === 'unmet'" color="warning" text-color="black" label="prereq" /><q-badge v-else-if="o.status === 'unchecked'" outline label="unchecked" /><q-badge color="blue-grey-8" :label="o.lvl || 1" /></q-item-section>
            </q-item></q-list></q-scroll-area>
          <q-separator vertical />
          <q-scroll-area class="col-6" style="height:100%"><div class="q-pa-md">
            <template v-if="cur"><div class="text-h6">{{ cur.name }}</div><div class="text-grey-5 q-my-sm">{{ cur.fx || 'Illustrative rules text.' }}</div>
              <q-banner v-if="cur.pre" dense rounded :class="cur.status === 'unmet' ? 'bg-warning text-black' : 'bg-grey-9'" ><template #avatar><q-icon :name="cur.status === 'met' ? 'check_circle' : 'warning'" /></template>Requires: {{ cur.pre.text }} — {{ cur.status === 'unmet' ? 'you do not meet this. Allowed, flagged until acknowledged.' : cur.status === 'unchecked' ? 'the editor cannot check this; confirm it yourself.' : 'met' }}</q-banner></template>
            <div v-else class="text-grey-6">Select an entry to see its details.</div></div></q-scroll-area>
        </div>
      </template>
      <q-separator />
      <q-card-actions>
        <q-btn color="primary" no-caps label="Accept" @click="accept" v-close-popup /><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn flat no-caps label="Clear" @click="clearSlot(sl)" v-close-popup />
        <q-space /><q-btn v-if="sl.value && ['unmet', 'unchecked'].includes(cur?.status)" outline no-caps color="warning" label="Acknowledge warning" @click="ackSlot(sl)" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
