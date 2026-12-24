<script setup>
// PROTOTYPE (#704) take C: the question, asked when a change leaves an item with fewer slots than property runes (a potency
// swap, a rune moved onto a full item, automatic bonus progression, a level change under it). One section per item, so a
// change that hits several items asks once. The answer joins that change's undo entry. Closing keeps what is ticked at the
// start (the earlier runes). Also opened by hand from the Runes dialog and the dormant chips on the cards.
import { ref, computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { fullName } from '../gear-prototype/gear.js'
import { slotCount, propStatus } from '../runes-prototype/runeRules.js'
import { dorm, setActive } from './dorm.js'
const { uids, fresh } = dorm.ask
const items = computed(() => state.gear.filter((g) => uids.includes(g.uid)).map((g) => ({ g, n: slotCount(g, state), ps: propStatus(g, state) })))
const sel = ref(Object.fromEntries(items.value.map(({ g, n }) => [g.uid, Array.from({ length: n }, (_, i) => i)])))
const cause = fresh ? state.history[state.history.length - 1]?.label : ''
const has = (g, i) => sel.value[g.uid].includes(i)
function toggle({ g, n }, i) {
  const s = sel.value[g.uid]
  if (n === 1) sel.value[g.uid] = [i]
  else if (s.includes(i)) sel.value[g.uid] = s.filter((x) => x !== i)
  else if (s.length < n) sel.value[g.uid] = [...s, i]
}
const left = (r) => r.n - sel.value[r.g.uid].length
const ready = computed(() => items.value.every((r) => !left(r)))
function done() { for (const { g } of items.value) setActive(g, sel.value[g.uid], { silent: fresh }); dorm.ask = null }
</script>
<template>
  <q-dialog :model-value="true" @hide="dorm.ask = null">
    <q-card class="tt-dialog-card" style="width:600px;max-width:96vw">
      <q-card-section class="row items-start no-wrap q-pb-sm">
        <div class="col"><div class="text-h6">Which runes stay active?</div><div v-if="cause" class="text-caption text-grey-5">{{ cause }}</div></div>
        <q-btn flat round dense icon="close" @click="dorm.ask = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pt-none" style="max-height:60vh;overflow:auto">
        <div v-for="r in items" :key="r.g.uid" class="q-mb-md">
          <div class="row items-center q-mb-xs"><b class="col">{{ fullName(r.g) }}</b><span class="text-caption" :class="left(r) ? 'text-amber-4' : 'text-grey-5'">{{ left(r) ? `Choose ${left(r)} more` : `${r.n} slot${r.n > 1 ? 's' : ''}, ${r.ps.length} runes` }}</span></div>
          <div class="row q-col-gutter-sm">
            <div v-for="x in r.ps" :key="x.i" class="col-6">
              <div class="da-card" :class="{ 'da-card--on': has(r.g, x.i), 'da-card--full': !has(r.g, x.i) && r.n > 1 && !left(r) }" tabindex="0" :role="r.n === 1 ? 'radio' : 'checkbox'" :aria-checked="has(r.g, x.i)" @click="toggle(r, x.i)" @keydown.space.prevent="toggle(r, x.i)" @keyup.enter="toggle(r, x.i)">
                <div class="row items-center no-wrap"><q-icon :name="has(r.g, x.i) ? 'check_circle' : 'bedtime'" size="18px" class="q-mr-sm" :color="has(r.g, x.i) ? 'deep-purple-3' : 'grey-6'" /><span class="text-weight-medium" :class="{ 'ep-struck': !has(r.g, x.i) }">{{ x.name }}</span></div>
                <div class="text-caption text-grey-5">{{ x.def?.fx }}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="text-caption text-grey-5">The others go dormant: they stay on the item and do nothing until it has a slot for them.</div>
      </q-card-section>
      <q-card-actions align="right"><q-btn unelevated no-caps color="primary" label="Done" :disable="!ready" @click="done" /></q-card-actions>
    </q-card>
  </q-dialog>
</template>
<style scoped>
.da-card { height: 100%; border-radius: 8px; padding: 10px 12px; border: 1px dotted rgba(255,255,255,.3); cursor: pointer; outline: none; }
.da-card--on { border: 1px solid #9575cd; background: rgba(126,87,194,.2); }
.da-card--full { cursor: default; opacity: .65; }
.da-card:hover:not(.da-card--full), .da-card:focus-visible { border-color: #fff; }
</style>
