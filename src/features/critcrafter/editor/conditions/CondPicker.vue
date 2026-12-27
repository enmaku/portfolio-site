<script setup>
// #666: add-condition dialog: who, search (a trailing number sets the value: "fri 2"), Common then A–Z,
// and a detail pane with the rules text, the value, and a preview of every number it would change. Enter applies.
import { ref, computed, watch } from 'vue'
import { immuneTo } from '../../engine/index.js'
import { CONDITIONS, COMMON, BY_ID, SUMMARY, setCondition, condText, isDamageAmount } from './conditions.js'
import { state, fmt } from '../store/index.js'
import { highlight } from './condPick.js'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
import { WHO, cardOf, setCond, previewDelta } from './condActions.js'
const q = ref('')
const search = ref(null)
const list = ref(null)
usePickerKeys({ search, list })
const value = ref(1)
const dmg = ref('1d6')
const dtype = ref('fire')
const DTYPES = ['bleed', 'fire', 'acid', 'cold', 'electricity', 'poison', 'mental', 'spirit', 'vitality', 'void', 'piercing', 'slashing', 'bludgeoning']
const who = computed({ get: () => state.condPicker?.who || 'self', set: (v) => { state.condPicker = { who: v } } })
const parsed = computed(() => { const m = q.value.trim().match(/^(.*?)\s*(\d+)?$/); return { text: (m?.[1] || '').toLowerCase(), n: m?.[2] ? Number(m[2]) : null } })
// Conditions the creature is immune to are hidden until "Show ineligible" (site standard).
const immune = computed(() => cardOf(who.value)?.immune)
const showBad = ref(false)
const isImmune = (c) => immuneTo(immune.value, { id: c.id })
const match = (c) => (showBad.value || !isImmune(c)) && (!parsed.value.text || c.name.toLowerCase().includes(parsed.value.text) || (SUMMARY[c.id] || '').toLowerCase().includes(parsed.value.text))
const groups = computed(() => {
  // Name matches first, then matches on the summary only.
  const named = (c) => c.name.toLowerCase().includes(parsed.value.text)
  // Cursebound is only an oracle's ("pickers hide ineligible": no other creature can have it).
  const can = (c) => !c.oracle || (who.value === 'self' && state.curseboundMax > 0)
  const all = CONDITIONS.filter(can).sort((a, b) => (parsed.value.text ? named(b) - named(a) : 0) || a.name.localeCompare(b.name)).filter(match)
  const byName = (a, b) => a.name.localeCompare(b.name)
  return parsed.value.text ? [{ label: 'Matches', items: all }] : [{ label: 'Common', items: COMMON.filter(match).sort(byName) }, { label: 'All conditions', items: all }]
})
const picked = ref({ id: null, text: '' })
const choose = (id) => { picked.value = { id, text: parsed.value.text } }
const firstId = computed(() => groups.value[0]?.items[0]?.id || null)
// #941: the highlight is worked out from the search, not remembered when the first row changes: searching
// "clumsy" leaves the same Clumsy row first, so the old watch on that row never fired and Enter did nothing.
const highlightedId = computed(() => highlight({ text: parsed.value.text, firstId: firstId.value, picked: picked.value }))
watch(() => parsed.value.n, (n) => { if (n) value.value = n })
const maxOf = (c) => (c.oracle ? state.curseboundMax : c.max || 9)
const d = computed(() => (highlightedId.value ? BY_ID[highlightedId.value] : null))
watch([value, d], () => { if (d.value?.oracle) value.value = Math.min(value.value, maxOf(d.value)) })
const current = (id) => state.conds[who.value].find((c) => c.id === id)
watch(highlightedId, (id) => { const c = id && current(id); value.value = parsed.value.n || (c?.value ? c.value : 1) })
const detail = computed(() => `${dmg.value.trim()} ${dtype.value}`)
const blocked = computed(() => !!d.value && immuneTo(immune.value, { id: d.value.id, detail: detail.value }))
const amountOk = computed(() => !d.value?.detail || isDamageAmount(dmg.value))
const preview = computed(() => (d.value ? previewDelta(who.value, setCondition(state.conds[who.value], d.value.id, d.value.valued ? value.value : 1, detail.value)) : []))
function apply() {
  if (!d.value || blocked.value || !amountOk.value) return
  setCond(who.value, d.value.id, d.value.valued ? value.value : 1, d.value.detail ? detail.value : undefined)
  state.condPicker = null
}
watch(() => state.condPicker, (o, prev) => { if (o && !prev) { q.value = ''; picked.value = { id: o.id || null, text: '' } } })
</script>
<template>
  <q-dialog aria-label="Add condition" :model-value="!!state.condPicker" @hide="state.condPicker = null">
    <q-card class="tt-dialog-card" style="width:820px;max-width:95vw">
      <q-card-section class="row items-center q-pb-sm">
        <div class="text-h6 col">Add condition</div>
        <q-btn-toggle v-model="who" role="group" aria-label="Who has the condition" no-caps unelevated dense toggle-color="primary" color="dark" :options="WHO.map((w) => ({ label: w.name, value: w.id }))" />
        <q-btn flat round dense icon="close" aria-label="Close" class="q-ml-sm" v-close-popup />
      </q-card-section>
      <div class="row no-wrap" style="height:480px">
        <div class="column no-wrap" style="width:320px;border-right:1px solid rgba(142,141,139,.3)">
          <q-input ref="search" v-model="q" dense outlined autofocus class="q-mx-sm" placeholder="Search, e.g. fri 2" aria-label="Search conditions" @keyup.enter="apply"><template #prepend><q-icon name="search" /></template></q-input>
          <q-toggle v-if="immune" v-model="showBad" dense size="sm" label="Show ineligible" class="q-mx-sm q-mt-xs text-caption" />
          <q-scroll-area class="col q-mt-sm">
            <q-list ref="list" v-roving dense role="listbox" aria-label="Conditions">
              <template v-for="g in groups" :key="g.label">
                <q-item-label header class="q-py-xs">{{ g.label }}</q-item-label>
                <q-item v-for="c in g.items" :key="g.label + c.id" clickable role="option" :aria-selected="highlightedId === c.id" :active="highlightedId === c.id" active-class="bg-blue-grey-9 text-white" @click="choose(c.id)">
                  <q-item-section><q-item-label>{{ c.name }}</q-item-label><q-item-label caption>{{ SUMMARY[c.id] || 'Rules text only' }}</q-item-label><q-item-label v-if="isImmune(c)" caption class="text-warning">Immune</q-item-label></q-item-section>
                  <q-item-section v-if="current(c.id)" side><q-chip dense color="primary" text-color="white">{{ c.valued ? 'Now ' + current(c.id).value : 'Active' }}</q-chip></q-item-section>
                </q-item>
              </template>
            </q-list>
          </q-scroll-area>
        </div>
        <div class="col column no-wrap q-pa-md" style="min-height:0">
          <template v-if="d">
            <div class="text-h6">{{ d.name }}</div>
            <div v-if="d.valued" class="row items-center q-gutter-sm q-my-sm">
              <span class="text-grey-5">Value</span>
              <q-btn-group unelevated><q-btn class="cc-step" icon="remove" aria-label="Lower the value" :disable="value <= 1" @click="value--" /><div class="cc-step row flex-center text-weight-medium" style="min-width:56px" aria-live="polite">{{ value }}</div><q-btn class="cc-step" icon="add" aria-label="Raise the value" :disable="value >= maxOf(d)" @click="value++" /></q-btn-group>
              <span v-if="current(d.id)" class="text-caption text-grey-5">now {{ current(d.id).value }}: applying replaces it</span>
            </div>
            <div v-if="d.detail" class="row q-gutter-sm q-my-sm"><q-input v-model="dmg" dense outlined label="Damage" style="width:110px" /><q-select v-model="dtype" dense outlined :options="DTYPES" label="Type" style="width:160px" /></div>
            <!-- The rules text and the preview scroll; the buttons below stay put. -->
            <div class="col scroll" style="min-height:0" tabindex="0" role="region" :aria-label="`${d.name}: rules and effects`">
            <div class="text-body2 text-grey-4">{{ condText(d.id) }}</div>
            <div class="cc-label q-mt-md">Would change</div>
            <div v-if="preview.length" class="row q-gutter-xs"><q-chip v-for="p in preview" :key="p.key" dense square>{{ p.label }} {{ p.flat ? p.from : fmt(p.from) }} → <b class="q-ml-xs" :class="p.to < p.from ? 'text-red-3' : 'text-green-3'">{{ p.flat ? p.to : fmt(p.to) }}</b></q-chip></div>
            <div v-else class="text-caption text-grey-6">{{ d.fx || d.implies ? 'Nothing right now (a worse penalty of the same type already applies, or nothing it affects).' : 'No numbers: shown as a badge with its rules text.' }}</div>
            </div>
            <div v-if="blocked" class="text-caption text-warning q-pt-sm" role="status">{{ WHO.find((w) => w.id === who)?.name }} is immune to this.</div>
            <div v-else-if="!amountOk" class="text-caption text-warning q-pt-sm" role="status">Damage must be dice (e.g. 2d6) or a number.</div>
            <div class="row justify-end q-gutter-sm q-pt-sm"><q-btn flat no-caps label="Cancel" v-close-popup /><q-btn color="primary" no-caps :label="current(d.id) ? 'Update' : 'Apply'" :disable="blocked || !amountOk" @click="apply" /></div>
          </template>
          <div v-else class="text-grey-6">Pick a condition. Type to search; a number at the end sets the value (“fri 2”, Enter).</div>
        </div>
      </div>
    </q-card>
  </q-dialog>
</template>
