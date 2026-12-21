<script setup>
// PROTOTYPE (#664) variant C: a change with consequences asks first. It lists what the change would flag, what granted
// slots it removes and what it fixes. Changing a pick below the current level also asks how: retrain now (earlier levels
// keep the old pick, as the rules' retraining does) or rewrite history (as if it had always been the new pick).
import { ref, computed, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { summary } from './boosts.js'
import { lv, requestChange, previewChange, valNow, clearPick } from './build.js'
const r = computed(() => lv.ripple)
const sl = computed(() => r.value && state.slots.find((s) => s.id === r.value.slotId))
const how = ref('retrain'); const clearBroken = ref(false)
watch(r, (v) => { if (v) { how.value = v.rewrites ? 'retrain' : 'rewrite'; clearBroken.value = false } })
// Recomputed for the chosen "how": retraining at the current level leaves earlier slots' checks untouched.
const res = computed(() => (r.value ? previewChange(sl.value, r.value.value, how.value === 'retrain' && r.value.rewrites ? state.level : null) : null))
const name = (id) => { const s = state.slots.find((x) => x.id === id) || {}; return { label: s.label || 'Granted slot', level: s.level, value: valNow(s) } }
const fmtV = (v) => (Array.isArray(v) ? v.join(', ') || 'cleared' : v && typeof v === 'object' ? summary(Object.values(v).filter(Array.isArray).flat()) || 'cleared' : v || 'cleared')
function applyIt() {
  const v = r.value; const broken = res.value.broken.map((b) => b.id)
  lv.ripple = null
  requestChange(sl.value, v.value, { confirmed: true, retrainAt: how.value === 'retrain' && v.rewrites ? state.level : null })
  if (clearBroken.value) for (const id of broken) { const s = state.slots.find((x) => x.id === id); if (s && valNow(s)) clearPick(s) }
}
</script>
<template>
  <q-dialog :model-value="!!r" @hide="lv.ripple = null">
    <q-card v-if="r && sl" style="width:560px;max-width:94vw">
      <q-card-section class="row items-center q-pb-none no-wrap"><div class="text-h6 col">Change {{ sl.label }}{{ sl.level > 1 ? ' (L' + sl.level + ')' : '' }} to {{ fmtV(r.value) }}?</div><q-btn flat round dense icon="close" v-close-popup /></q-card-section>
      <q-card-section v-if="r.rewrites">
        <div class="cc-label">How</div>
        <q-option-group v-model="how" dense :options="[
          { value: 'retrain', label: `Retrain at level ${state.level}: levels ${sl.level}–${state.level - 1} keep ${fmtV(valNow(sl))}` },
          { value: 'rewrite', label: `Rewrite history: ${fmtV(r.value)} from level ${sl.level}, as if always chosen` }]" />
        <div class="text-caption text-grey-6 q-mt-xs">Retraining takes downtime at the table (a week for a feat); the editor doesn't track time.</div>
      </q-card-section>
      <q-card-section>
        <template v-if="res.broken.length">
          <div class="cc-label text-warning">This flags {{ res.broken.length }} later choice{{ res.broken.length > 1 ? 's' : '' }}</div>
          <div v-for="b in res.broken" :key="b.id" class="row no-wrap q-mb-xs"><q-icon :name="b.status === 'shaky' ? 'link' : 'warning'" :color="b.status === 'shaky' ? 'amber-3' : 'warning'" size="18px" class="q-mr-sm" />
            <div><b>{{ name(b.id).value }}</b> <span class="text-grey-5">· {{ name(b.id).label }} (L{{ name(b.id).level }}{{ name(b.id).level > state.level ? ', planned' : '' }})</span><div class="text-caption text-grey-5">{{ b.why }}</div></div></div>
          <q-checkbox v-model="clearBroken" dense class="q-mt-xs" label="Also clear those choices (otherwise they stay, flagged)" />
        </template>
        <template v-if="res.gone.length"><div class="cc-label q-mt-sm">Removes</div><div v-for="b in res.gone" :key="b.id" class="text-grey-4">{{ name(b.id).label }} (empty)</div></template>
        <template v-if="res.fixed.length"><div class="cc-label q-mt-sm text-positive">Fixes</div><div v-for="b in res.fixed" :key="b.id" class="text-grey-4">{{ name(b.id).value }} · {{ name(b.id).label }} (L{{ name(b.id).level }})</div></template>
        <div v-if="!res.broken.length && !res.gone.length && !res.fixed.length" class="text-grey-5">Nothing else changes.</div>
      </q-card-section>
      <q-separator />
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps :label="r.rewrites && how === 'retrain' ? 'Retrain' : 'Change'" @click="applyIt" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
