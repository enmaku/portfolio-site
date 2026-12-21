<script setup>
// PROTOTYPE (#663). One pet choice in a dialog, the feat picker's pattern: list left, details right, Accept / Cancel / Clear.
// Familiar abilities are a checklist with a count; eidolon boosts are the mobile flow's tap-to-highlight, exactly four.
// Used by layouts A and B; layout C edits in place in its builder instead.
import { computed, ref, watch } from 'vue'
import { state, petName } from '../editor-prototype/store.js'
import { choicesFor, setChoice, ABILS } from './pets.js'
const row = computed(() => state.petChoice && choicesFor(state.petChoice.pet).find((r) => r.key === state.petChoice.key))
const staged = ref(null)
const q = ref('')
const focus = ref(null)
watch(row, (r) => {
  if (!r) return
  const p = state.pets[r.pet]
  q.value = ''
  if (r.kind === 'multi') staged.value = [...(r.key === 'abilities' ? p.abilities : p.resist)]
  else if (r.kind === 'boosts') staged.value = [...(p.boosts[r.key.slice(7)] || [])]
  else staged.value = r.kind === 'name' ? p.name : p[r.key] ?? null
  focus.value = r.kind === 'single' ? staged.value : null
}, { immediate: true })
const opts = computed(() => (row.value?.options || []).filter((o) => o.name.toLowerCase().includes(q.value.toLowerCase())))
const cur = computed(() => (row.value?.options || []).find((o) => o.name === focus.value))
const groups = computed(() => [...new Set(opts.value.map((o) => o.group || ''))])
function toggle(n) {
  const i = staged.value.indexOf(n)
  if (i >= 0) staged.value.splice(i, 1)
  else if (staged.value.length < row.value.count) staged.value.push(n)
  focus.value = n
}
const close = () => { state.petChoice = null }
function accept() { setChoice(row.value.pet, row.value.key, staged.value); close() }
function clear() { setChoice(row.value.pet, row.value.key, row.value.kind === 'multi' || row.value.kind === 'boosts' ? [] : null); close() }
const canAccept = computed(() => (row.value?.kind === 'boosts' ? staged.value.length === 4 : row.value?.kind === 'name' ? true : row.value?.kind === 'multi' ? true : !!staged.value))
</script>
<template>
  <q-dialog :model-value="!!row" @hide="close">
    <q-card v-if="row" class="column no-wrap" :style="row.kind === 'single' || row.kind === 'multi' ? 'width:900px;max-width:94vw;height:600px;max-height:90vh' : 'width:460px'">
      <q-card-section class="row items-center q-pb-none no-wrap">
        <div class="col"><div class="text-caption text-grey-5">{{ petName(row.pet) }}<template v-if="row.level > 1"> · level {{ row.level }}</template><template v-if="row.status === 'planned'"> · planned</template></div><div class="text-h6">{{ row.label }}</div></div>
        <q-btn flat round dense icon="close" v-close-popup />
      </q-card-section>
      <q-card-section v-if="row.source" class="q-py-xs text-caption text-grey-5">From {{ row.source }}<template v-if="row.daily"> · chosen again at each day's preparations, like prepared spells</template></q-card-section>
      <q-card-section v-if="row.kind === 'name'"><q-input v-model="staged" dense outlined autofocus :placeholder="petName(row.pet)" @keyup.enter="accept" /><div class="text-caption text-grey-5 q-mt-xs">Pathbuilder glues a companion's name to its kind; the editor keeps the name on its own and exports it the way Pathbuilder does.</div></q-card-section>
      <q-card-section v-else-if="row.kind === 'info'"><div>{{ row.value }}</div><div class="text-grey-5 q-mt-sm">{{ row.text }}</div></q-card-section>
      <q-card-section v-else-if="row.kind === 'boosts'">
        <div class="text-grey-5 q-mb-sm">Choose four different attributes. Each is +1 to the modifier (toy; the half-boost rule above +4 is the engine's job).</div>
        <div class="row q-gutter-sm"><q-btn v-for="a in ABILS" :key="a" no-caps :outline="!staged.includes(a)" :color="staged.includes(a) ? 'primary' : 'grey-6'" :label="a" @click="toggle(a)" /></div>
        <div class="q-mt-sm text-caption" :class="staged.length === 4 ? 'text-positive' : 'text-grey-5'">{{ staged.length }} of 4</div>
      </q-card-section>
      <template v-else>
        <div class="row items-center q-px-md q-pb-xs"><div class="col text-caption" :class="row.kind === 'multi' && staged.length < row.count ? 'text-warning' : 'text-grey-5'"><template v-if="row.kind === 'multi'">{{ staged.length }} of {{ row.count }} chosen</template></div>
          <q-input v-model="q" dense outlined clearable placeholder="Search" style="width:220px"><template #prepend><q-icon name="search" /></template></q-input></div>
        <q-separator />
        <div class="row col no-wrap" style="min-height:0">
          <q-scroll-area class="col-6" style="height:100%"><q-list dense>
            <template v-for="g in groups" :key="g">
              <q-item-label v-if="g" header class="text-primary">{{ g === 'master' ? 'Master abilities' : 'Familiar abilities' }}</q-item-label>
              <q-item v-for="o in opts.filter((x) => (x.group || '') === g)" :key="o.name" clickable v-ripple :active="row.kind === 'single' ? staged === o.name : focus === o.name" active-class="bg-primary text-white"
                @click="row.kind === 'multi' ? toggle(o.name) : (staged = o.name, focus = o.name)">
                <q-item-section v-if="row.kind === 'multi'" side><q-checkbox :model-value="staged.includes(o.name)" dense @update:model-value="toggle(o.name)" /></q-item-section>
                <q-item-section>{{ o.name }}</q-item-section>
              </q-item>
            </template>
          </q-list></q-scroll-area>
          <q-separator vertical />
          <q-scroll-area class="col-6" style="height:100%"><div class="q-pa-md">
            <template v-if="cur"><div class="text-h6">{{ cur.name }}</div><div class="text-grey-4 q-my-sm">{{ cur.fx }}</div></template>
            <div v-else class="text-grey-6">Select an entry to see its details.</div>
          </div></q-scroll-area>
        </div>
      </template>
      <q-separator />
      <q-card-actions v-if="row.kind !== 'info'">
        <q-btn color="primary" no-caps :label="row.kind === 'boosts' ? 'Apply' : 'Accept'" :disable="!canAccept" @click="accept" /><q-btn flat no-caps label="Cancel" v-close-popup />
        <q-btn v-if="row.kind !== 'name'" flat no-caps label="Clear" @click="clear" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
