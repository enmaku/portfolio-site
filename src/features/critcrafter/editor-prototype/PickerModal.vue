<script setup>
// Pathbuilder-style picker: opens over the sheet, list on the left, details on the right, Accept / Cancel / Clear.
import { ref, computed } from 'vue'
import { state, ABILS, SKILLS, optionsFor, setPick, setBoosts, clearSlot, ackSlot, fmt } from './store.js'
const sl = computed(() => state.slots.find((s) => s.id === state.picking))
const tab = ref('cat'); const q = ref('')
const staged = ref(sl.value?.kind === 'boost' ? [...sl.value.value] : sl.value?.value || null)
const opts = computed(() => (sl.value.kind === 'skill' ? SKILLS.map((n) => ({ name: n, status: 'ok' })) : optionsFor(sl.value, tab.value)).filter((o) => o.name.toLowerCase().includes(q.value.toLowerCase())))
const cur = computed(() => (sl.value.kind === 'feat' || sl.value.kind === 'skill' || sl.value.kind === 'pick') ? opts.value.find((o) => o.name === staged.value) || optionsFor(sl.value, 'all').find((o) => o.name === staged.value) : null)
function boost(a) { const i = staged.value.indexOf(a); if (i >= 0) staged.value.splice(i, 1); else if (staged.value.length < sl.value.count) staged.value.push(a) }
function accept() { if (sl.value.kind === 'boost') setBoosts(sl.value, staged.value); else if (staged.value) setPick(sl.value, staged.value); state.picking = null }
</script>
<template>
  <div v-if="sl" class="modalbg" @click.self="state.picking = null">
    <div class="modal">
      <div class="row"><h2 class="grow">Level {{ sl.level }} · {{ sl.label }}</h2><button class="ghost" @click="state.picking = null">✕</button></div>
      <template v-if="sl.kind === 'boost'">
        <div class="dim">Choose {{ sl.count }}. A boost is +2 below 18 and +1 at 18 or higher.</div>
        <div class="row wrap"><button v-for="a in ABILS" :key="a" :class="{ on: staged.includes(a) }" @click="boost(a)">{{ a }} <small v-if="staged.includes(a)">x{{ staged.filter((v) => v === a).length }}</small></button>
          <button v-if="!sl.distinct" @click="staged.length < sl.count && staged.push('Int')">+ Int</button><span class="chip">{{ staged.length }} / {{ sl.count }}</span></div>
        <div class="grow"></div>
      </template>
      <template v-else>
        <div class="row"><div class="tabs grow"><button v-if="sl.kind === 'feat'" class="tab" :class="{ on: tab === 'cat' }" @click="tab = 'cat'">{{ sl.label }}s</button><button v-if="sl.kind === 'feat'" class="tab" :class="{ on: tab === 'all' }" @click="tab = 'all'">All feats</button></div><input v-model="q" placeholder="Search"></div>
        <div class="row grow" style="min-height:0;align-items:stretch">
          <div class="scroll" style="width:46%;border:1px solid var(--line);border-radius:6px;padding:4px">
            <div v-for="o in opts" :key="o.name" class="optrow" :class="{ sel: staged === o.name, dis: o.status === 'unmet' }" @click="staged = o.name">
              {{ o.name }} <span v-if="o.status === 'unmet'" class="chip warn">prereq</span><span v-else-if="o.status === 'unchecked'" class="chip">unchecked</span><span class="lvb">{{ o.lvl || 1 }}</span>
            </div>
          </div>
          <div class="scroll grow panel">
            <template v-if="cur"><h2>{{ cur.name }}</h2><div class="dim" style="margin:4px 0">{{ cur.fx || 'Illustrative rules text.' }}</div>
              <div v-if="cur.pre" :class="cur.status === 'unmet' ? 'warnt' : cur.status === 'unchecked' ? 'dim' : 'accent'">Requires: {{ cur.pre.text }} — {{ cur.status === 'unmet' ? 'you do not meet this. Allowed, flagged until acknowledged.' : cur.status === 'unchecked' ? 'the editor cannot check this; confirm it yourself.' : 'met' }}</div></template>
            <div v-else class="dim">Select an entry to see its details.</div>
          </div>
        </div>
      </template>
      <div class="row"><button class="on" @click="accept">Accept</button><button @click="state.picking = null">Cancel</button><button @click="clearSlot(sl); state.picking = null">Clear</button>
        <span class="grow"></span><button v-if="sl.value && ['unmet','unchecked'].includes(cur?.status)" @click="ackSlot(sl); state.picking = null">Acknowledge warning</button><span class="dim">{{ fmt(0) === '+0' ? '' : '' }}</span></div>
    </div>
  </div>
</template>
