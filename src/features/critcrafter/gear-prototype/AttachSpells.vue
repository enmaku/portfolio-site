<script setup>
// PROTOTYPE (#668): "Attach spells" from a Gear row's ... menu. Turns any item into a staff (charges, a list of spells) or a
// wand (one spell, once a day). Saved on the item (it.magic); the Spells tab then follows it automatically.
import { ref, computed, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { CATALOG as SPELLS, rl } from '../editor-prototype/spells.js'
import { gs, itemMagic, setMagic, noSourceWhy } from './gear.js'
const it = computed(() => state.gear.find((g) => g.uid === gs.attach))
const f = ref(null)
const showAll = ref(false)
watch(it, (x) => {
  if (!x) return
  const m = itemMagic(x)
  f.value = { kind: m?.kind || 'staff', tradition: m?.tradition || 'arcane', charges: m?.charges || 3, spells: (m?.spells || []).map((s) => s.n) }
  showAll.value = false
}, { immediate: true })
const options = computed(() => SPELLS.filter((s) => s.s !== 'focus' && (showAll.value || s.t.includes(f.value.tradition) || f.value.spells.includes(s.n)))
  .sort((a, b) => a.r - b.r || a.n.localeCompare(b.n))
  .map((s) => ({ value: s.n, label: s.n, caption: `${rl(s.r)} · ${s.t.join(', ')}`, off: !s.t.includes(f.value.tradition) })))
const single = computed(() => f.value.kind === 'wand')
const model = computed({
  get: () => (single.value ? f.value.spells[0] ?? null : f.value.spells),
  set: (v) => { f.value.spells = single.value ? (v ? [v] : []) : v },
})
watch(() => f.value?.kind, (k) => { if (k === 'wand' && f.value.spells.length > 1) f.value.spells = f.value.spells.slice(0, 1) })
const had = computed(() => !!itemMagic(it.value || {})?.spells?.length)
function save() {
  const spells = f.value.spells.map((n) => ({ n, r: SPELLS.find((s) => s.n === n)?.r ?? 1 }))
  setMagic(it.value, { kind: f.value.kind, tradition: f.value.tradition, charges: f.value.kind === 'staff' ? Math.max(1, f.value.charges | 0) : undefined, spells })
  gs.attach = null
}
function clear() { setMagic(it.value, null); gs.attach = null }
</script>
<template>
  <q-dialog :model-value="!!it" @hide="gs.attach = null">
    <q-card v-if="it && f" class="tt-dialog-card" style="width: 480px; max-width: 94vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">{{ had ? 'Spells on' : 'Attach spells to' }} {{ it.name }}</div><div class="text-caption text-grey-5">Its spells show on the Spells tab while you carry it.</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="gs.attach = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="column q-gutter-sm">
        <q-btn-toggle v-model="f.kind" spread no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'Staff: charges, several spells', value: 'staff' }, { label: 'Wand: one spell, once a day', value: 'wand' }]" />
        <div class="row q-gutter-sm">
          <q-select v-model="f.tradition" dense outlined class="col" :options="['arcane', 'divine', 'occult', 'primal']" label="Tradition" />
          <q-input v-if="f.kind === 'staff'" v-model.number="f.charges" type="number" min="1" dense outlined class="col" label="Charges per day" />
        </div>
        <q-select v-model="model" :multiple="!single" :use-chips="!single" dense outlined emit-value map-options clearable :options="options" :label="single ? 'Spell' : 'Spells'">
          <template #option="{ itemProps, opt }"><q-item v-bind="itemProps" dense><q-item-section><q-item-label>{{ opt.label }}</q-item-label><q-item-label caption :class="opt.off ? 'text-warning' : ''">{{ opt.caption }}</q-item-label></q-item-section></q-item></template>
        </q-select>
        <q-toggle v-model="showAll" dense size="sm" label="Show ineligible" class="text-caption text-grey-5"><q-tooltip>Spells not on the {{ f.tradition }} list</q-tooltip></q-toggle>
        <div v-if="noSourceWhy({ ...it, magic: { kind: f.kind, tradition: f.tradition, spells: f.spells.map((n) => ({ n })) } }) && f.spells.length" class="text-caption text-warning"><q-icon name="warning" /> {{ noSourceWhy({ ...it, magic: { kind: f.kind, tradition: f.tradition, spells: f.spells.map((n) => ({ n })) } }) }}: it won't show on the Spells tab.</div>
      </q-card-section>
      <q-card-actions class="q-px-md q-pb-md">
        <q-btn v-if="had" flat no-caps color="negative" icon="delete" label="Remove spells" @click="clear" />
        <q-space />
        <q-btn flat no-caps label="Cancel" @click="gs.attach = null" />
        <q-btn unelevated no-caps color="primary" :label="had ? 'Save' : 'Attach'" :disable="!f.spells.length" @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
