<script setup>
// PROTOTYPE (#664) variant B: a guided level-up (and creation) in the planner drawer. "+" on the level starts it. One step
// per choice the new level brings (pre-filled when planned ahead), then a Review step: what the level gives, which numbers
// moved, anything still open or flagged. The sheet shows the new level live; Cancel puts everything back.
import { ref, computed, watch } from 'vue'
import { state, ABILS, SKILLS } from '../editor-prototype/store.js'
import { lv, candidates, requestChange, statusOf, analysis, valNow, finishGuide, cancelGuide, statDeltas } from './build.js'
import { FEATURES } from './catalog.js'
const g = computed(() => lv.guide)
// Choices still open from earlier levels come first (catch-up), then the new level's, then Review. Fixed when the guide
// opens, so a step doesn't vanish once chosen.
const openEarlier = state.slots.filter((s) => g.value && s.level < g.value.to && statusOf(s) === 'todo').map((s) => s.id)
const steps = computed(() => [...state.slots.filter((s) => (s.level === g.value.to || openEarlier.includes(s.id)) && !s.unsupported), { id: 'review', label: 'Review' }])
const step = computed(() => steps.value[Math.min(g.value.step, steps.value.length - 1)])
const sl = computed(() => (step.value.id === 'review' ? null : state.slots.find((s) => s.id === step.value.id)))
const q = ref(''); const showBad = ref(false)
watch(() => g.value.step, () => { q.value = ''; showBad.value = false })
const opts = computed(() => (sl.value && (sl.value.kind === 'feat' || sl.value.kind === 'pick') ? candidates(sl.value) : []))
const shown = computed(() => {
  const n = q.value.trim().toLowerCase()
  const m = opts.value.filter((e) => e.status !== 'other' && e.status !== 'high' && (!n || e.name.toLowerCase().includes(n) || e.traits.some((t) => t.toLowerCase() === n)))
  return { good: m.filter((e) => ['ok', 'unchecked'].includes(e.status)), bad: m.filter((e) => !['ok', 'unchecked'].includes(e.status)) }
})
const go = (i) => { g.value.step = Math.max(0, Math.min(steps.value.length - 1, i)) }
const choose = (v, next = false) => { requestChange(sl.value, v); if (next) go(g.value.step + 1) }
function boost(a) {
  const v = [...(valNow(sl.value) || [])]; const i = v.indexOf(a)
  if (i >= 0) v.splice(i, 1); else if (v.length < sl.value.count) v.push(a)
  requestChange(sl.value, v)
}
const deltas = computed(() => (step.value.id === 'review' ? statDeltas(g.value.stats) : []))
const levelSlots = computed(() => steps.value.filter((s) => s.id !== 'review'))
const stepIcon = (s) => (s.id === 'review' ? 'flag' : { ok: 'check_circle', acked: 'check_circle', todo: 'radio_button_unchecked', unmet: 'warning', unchecked: 'help', shaky: 'link' }[statusOf(s)] || 'radio_button_unchecked')
const stepColor = (s) => (s.id === 'review' ? 'grey-5' : { ok: 'positive', acked: 'positive', unmet: 'warning', unchecked: 'warning', shaky: 'amber-3' }[statusOf(s)] || 'grey-6')
</script>
<template>
  <div v-if="g" class="column no-wrap" style="height:100%">
    <div class="q-pa-sm">
      <div class="text-h6">{{ g.creating ? 'New character' : 'Level up to ' + g.to }}</div>
      <div class="row items-center q-gutter-xs q-mt-xs">
        <q-btn v-for="(s, i) in steps" :key="s.id" dense flat round size="sm" :icon="stepIcon(s)" :color="i === g.step ? 'primary' : stepColor(s)" @click="go(i)"><q-tooltip>{{ s.label }}{{ s.level > 1 ? ' (L' + s.level + ')' : '' }}</q-tooltip></q-btn>
      </div>
    </div>
    <q-separator />
    <template v-if="sl">
      <div class="q-px-sm q-pt-sm"><div class="text-subtitle1 text-weight-bold">{{ sl.label }}<span v-if="sl.level < g.to" class="text-caption text-amber-5"> · level {{ sl.level }}, still open</span></div>
        <div class="text-caption text-grey-5">Step {{ g.step + 1 }} of {{ steps.length }} · now: {{ (sl.kind === 'boost' ? (valNow(sl) || []).join(' ') : valNow(sl)) || 'not selected' }}</div>
        <div v-for="(p, i) in analysis[sl.id]?.problems || []" :key="i" class="text-caption text-warning">{{ p.text }}: {{ p.why }}</div>
      </div>
      <!-- boosts and skill increases inline -->
      <div v-if="sl.kind === 'boost'" class="q-pa-sm"><div class="text-caption text-grey-5 q-mb-xs">Choose {{ sl.count }}{{ sl.distinct ? ', all different' : '' }}.</div>
        <div class="row q-gutter-xs"><q-btn v-for="a in ABILS" :key="a" dense no-caps :color="(valNow(sl) || []).includes(a) ? 'primary' : 'grey-9'" :label="a" @click="boost(a)" /></div>
        <div class="text-caption q-mt-xs">{{ (valNow(sl) || []).length }} / {{ sl.count }}</div></div>
      <q-scroll-area v-else-if="sl.kind === 'skill'" class="col"><q-list dense><q-item v-for="k in SKILLS" :key="k" clickable :active="valNow(sl) === k" active-class="bg-primary text-white" @click="choose(k)" @dblclick="choose(k, true)"><q-item-section>{{ k }}</q-item-section></q-item></q-list></q-scroll-area>
      <template v-else>
        <div class="row q-px-sm q-pt-sm no-wrap items-center"><q-input v-model="q" dense outlined clearable placeholder="Search" class="col"><template #prepend><q-icon name="search" /></template></q-input>
          <q-btn flat dense round icon="open_in_full" @click="state.picking = sl.id"><q-tooltip>Full picker: filters, details</q-tooltip></q-btn></div>
        <div class="q-px-sm text-caption text-grey-6">{{ shown.good.length }} eligible<template v-if="shown.bad.length"> · {{ shown.bad.length }} not</template> · double-click to choose and go on</div>
        <q-virtual-scroll class="col" :items="[...shown.good, ...(showBad ? shown.bad : []), ...(shown.bad.length ? [{ _more: true }] : [])]" virtual-scroll-item-size="44" v-slot="{ item }">
          <q-item v-if="item._more" :key="'more'" dense clickable class="text-grey-5" @click="showBad = !showBad"><q-item-section>{{ showBad ? 'Hide' : 'Show' }} {{ shown.bad.length }} not eligible</q-item-section></q-item>
          <q-item v-else :key="item.name" dense clickable :active="valNow(sl) === item.name" active-class="bg-primary text-white" style="min-height:44px" @click="choose(item.name)" @dblclick="choose(item.name, true)">
            <q-item-section><q-item-label :class="['ok', 'unchecked'].includes(item.status) ? '' : 'text-grey-6'">{{ item.name }}</q-item-label><q-item-label caption lines="1" :class="item.status === 'unmet' ? 'text-warning' : 'text-grey-6'">{{ item.why || item.fx }}</q-item-label></q-item-section>
            <q-item-section v-if="item.lvl" side><q-badge color="blue-grey-8" :label="item.lvl" /></q-item-section>
          </q-item>
        </q-virtual-scroll>
      </template>
    </template>
    <q-scroll-area v-else class="col"><div class="q-pa-sm">
      <div class="cc-label">{{ g.creating ? 'Level 1 gives' : 'Level ' + g.to + ' gives' }}</div>
      <div v-for="f in FEATURES[g.to]" :key="f">{{ f }}</div><div v-if="!FEATURES[g.to]?.length" class="text-grey-6">No new class features.</div>
      <div class="cc-label q-mt-md">Your choices</div>
      <div v-for="s in levelSlots" :key="s.id" class="row no-wrap"><q-icon :name="stepIcon(s)" :color="stepColor(s)" size="16px" class="q-mr-xs q-mt-xs" /><div><span class="text-grey-5">{{ s.label }}:</span> {{ (s.kind === 'boost' ? (valNow(s) || []).join(' ') : valNow(s)) || 'not selected' }}</div></div>
      <div class="cc-label q-mt-md">Numbers that changed</div>
      <div v-for="d in deltas" :key="d.k">{{ d.label }} <span class="text-grey-5">{{ d.from }} →</span> <b class="text-positive">{{ d.to }}</b></div>
      <div v-if="!deltas.length" class="text-grey-6">None.</div>
    </div></q-scroll-area>
    <q-separator />
    <div class="row q-pa-sm q-gutter-sm no-wrap">
      <q-btn flat dense no-caps label="Cancel" @click="cancelGuide" />
      <q-space />
      <q-btn flat dense no-caps label="Back" :disable="g.step === 0" @click="go(g.step - 1)" />
      <q-btn v-if="step.id !== 'review'" color="primary" dense no-caps label="Next" @click="go(g.step + 1)" />
      <q-btn v-else color="primary" dense no-caps label="Finish" @click="finishGuide" />
    </div>
  </div>
</template>
