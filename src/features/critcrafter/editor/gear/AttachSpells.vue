<script setup>
// (#668): "Attach spells" from a Gear row's ... menu. Turns any item into a staff (charges, a list of spells) or a
// wand (one spell, once a day). Saved on the item (it.magic); the Spells tab then follows it automatically.
import { ref, computed, watch } from 'vue'
import { state, view } from '../store/index.js'
import { sp, spellInfo, rl } from '../spells/spells.js'
import { gs, itemMagic, setMagic, draftWhy } from './gear.js'
const it = computed(() => state.gear.find((g) => g.uid === gs.attach))
const f = ref(null)
// Spells chosen for this item, kept on it: what "Remove spells" takes off. A published staff's or wand's own are not.
const saved = computed(() => view.value?.character.inventory.items.find((x) => x.uid === gs.attach)?.spells)
// A wand with no spell of its own takes one, of its rank; choosing it needs no editor option.
const choose = computed(() => (it.value && itemMagic(it.value)?.choose) || null)
watch(() => it.value?.uid, () => {
  if (!it.value) return
  const m = itemMagic(it.value)
  const published = !!m && !saved.value && !m.choose
  f.value = {
    kind: m?.kind || (choose.value ? 'wand' : 'staff'), tradition: m?.tradition || 'arcane',
    // Blank: a published staff's charges follow the highest spell slot.
    charges: m?.charges || (published ? null : 3), spells: (m?.spells || []).map((s) => s.name), ranks: Object.fromEntries((m?.spells || []).map((s) => [s.name, s.rank])),
  }
}, { immediate: true })
const rankOf = (n) => f.value.ranks[n] ?? choose.value ?? spellInfo(n)?.r ?? 1
const magic = computed(() => ({
  kind: f.value.kind, attached: !choose.value, tradition: f.value.tradition, ...(f.value.kind === 'staff' && f.value.charges > 0 && { charges: f.value.charges }),
  spells: f.value.spells.map((n) => ({ n, r: rankOf(n) })),
}))
const why = computed(() => (f.value.spells.length ? draftWhy(it.value, magic.value) : ''))
// Spells are chosen with the Spells tab's picker (sp.pickFor with a draft target), one at a time.
const byRank = computed(() => [...new Set(f.value.spells.map(rankOf))].sort((a, b) => a - b)
  .map((r) => ({ r, names: f.value.spells.map((n, idx) => ({ n, idx })).filter((x) => rankOf(x.n) === r) })))
function pickSpell(idx = null) {
  sp.pickFor = { list: 'item', rank: choose.value, idx, draft: { name: it.value.nick || it.value.name, tradition: f.value.tradition, slots: {}, adj: {},
    onPick: (n, i) => { const l = [...f.value.spells]; if (f.value.kind === 'wand') f.value.spells = [n]; else if (i == null) { if (!l.includes(n)) f.value.spells = [...l, n] } else { l[i] = n; f.value.spells = [...new Set(l)] } } } }
}
const removeAt = (idx) => { f.value.spells = f.value.spells.filter((_, i) => i !== idx) }
watch(() => f.value?.kind, (k) => { if (k === 'wand' && f.value.spells.length > 1) f.value.spells = f.value.spells.slice(0, 1) })
const had = computed(() => !!saved.value)
function save() {
  setMagic(it.value, magic.value)
  gs.attach = null
}
function clear() { setMagic(it.value, null); gs.attach = null }
</script>
<template>
  <q-dialog :aria-label="choose ? 'Choose spell' : 'Attach spells'" :model-value="!!it" @hide="gs.attach = null">
    <q-card v-if="it && f" class="tt-dialog-card" style="width: 480px; max-width: 94vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">{{ choose ? 'Spell in' : had ? 'Spells on' : 'Attach spells to' }} {{ it.nick || it.name }}</div><div class="text-caption text-grey-5">Its spells show on the Spells tab while you carry it.</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="gs.attach = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="column q-gutter-sm">
        <div class="row q-gutter-sm">
          <q-select v-model="f.kind" dense outlined emit-value map-options class="col" :options="[{ label: 'Staff', value: 'staff', caption: 'Charges per day, several spells' }, { label: 'Wand', value: 'wand', caption: 'One spell, once a day' }]" label="Type" :disable="!!choose">
            <template #option="{ itemProps, opt }"><q-item v-bind="itemProps" dense><q-item-section><q-item-label>{{ opt.label }}</q-item-label><q-item-label caption>{{ opt.caption }}</q-item-label></q-item-section></q-item></template>
          </q-select>
          <q-select v-model="f.tradition" dense outlined class="col" :options="['arcane', 'divine', 'occult', 'primal']" label="Tradition" />
          <q-input v-if="f.kind === 'staff'" v-model.number="f.charges" type="number" min="1" dense outlined class="col" label="Charges per day" :placeholder="f.charges ? undefined : 'Highest slot rank'" :stack-label="!f.charges" />
        </div>
        <template v-if="f.kind === 'wand'">
          <div class="cc-label q-mt-sm">Spell</div>
          <q-list :role="f.spells.length ? 'list' : 'group'" dense bordered separator class="rounded-borders">
            <q-item v-if="f.spells.length"><q-item-section><q-item-label>{{ f.spells[0] }}</q-item-label><q-item-label caption>{{ rl(rankOf(f.spells[0])) }}</q-item-label></q-item-section>
              <q-item-section side><q-btn dense flat round icon="swap_horiz" :aria-label="`Replace ${f.spells[0]}`" @click="pickSpell(0)"><q-tooltip>Replace</q-tooltip></q-btn></q-item-section></q-item>
            <q-item v-else clickable role="button" @click="pickSpell()"><q-item-section avatar><q-icon name="add" color="primary" /></q-item-section><q-item-section class="text-primary">Choose a spell</q-item-section></q-item>
          </q-list>
        </template>
        <template v-else>
          <div class="row items-center q-mt-sm"><div class="cc-label col">Spells</div><q-btn dense flat no-caps color="primary" icon="add" label="Add a spell" @click="pickSpell()" /></div>
          <q-list dense bordered class="rounded-borders">
            <template v-for="g in byRank" :key="g.r">
              <q-item-label header class="q-py-xs text-grey-5">{{ rl(g.r) }}</q-item-label>
              <q-item v-for="x in g.names" :key="x.n"><q-item-section>{{ x.n }}</q-item-section>
                <q-item-section side><div class="row no-wrap"><q-btn dense flat round icon="swap_horiz" :aria-label="`Replace ${x.n}`" @click="pickSpell(x.idx)"><q-tooltip>Replace</q-tooltip></q-btn><q-btn dense flat round icon="delete" color="negative" :aria-label="`Delete ${x.n}`" @click="removeAt(x.idx)"><q-tooltip>Delete</q-tooltip></q-btn></div></q-item-section></q-item>
            </template>
            <q-item v-if="!f.spells.length"><q-item-section class="text-grey-6">No spells yet.</q-item-section></q-item>
          </q-list>
        </template>
        <div v-if="why" class="text-caption text-warning"><q-icon name="warning" /> {{ why }}: it won't show on the Spells tab.</div>
      </q-card-section>
      <q-card-actions class="q-px-md q-pb-md">
        <q-btn v-if="had" flat no-caps color="negative" icon="delete" label="Remove spells" @click="clear" />
        <q-space />
        <q-btn flat no-caps label="Cancel" @click="gs.attach = null" />
        <q-btn unelevated no-caps color="primary" :label="had ? 'Save' : choose ? 'Accept' : 'Attach'" :disable="!f.spells.length" @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
