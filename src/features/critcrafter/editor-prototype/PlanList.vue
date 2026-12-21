<script setup>
// The planner: every level's choices. Future levels are dimmed (planned, not yet applied).
// #664: levels past the next one fold into one "Planned" group so the planner never becomes a wall of choices; each
// flagged row says why in one line (the chain); a row just added by a level-up is marked New; retrains show their history.
import { ref, computed } from 'vue'
import { state, slotText, petName } from './store.js'
import { choicesFor, petIds, openChoice, ICON, iconTint, STATUS_ICON } from '../pets-prototype/pets.js'
import { lv, analysis, statusOf, valNow } from '../levelup-prototype/build.js'
const props = defineProps({ levelOnly: { type: Number, default: 0 } })
// #663: in layouts A and C the planner also lists each pet's choices at their level (B gives each pet its own plan).
const petRows = () => (state.petVariant === 'B' ? [] : petIds().flatMap((id) => choicesFor(id).filter((r) => r.kind !== 'name' && !r.sub)))
const levels = () => [...new Set([...state.slots.map((s) => s.level), ...petRows().map((r) => r.level)])].sort((a, b) => a - b)
const openPet = (r) => (state.petVariant === 'C' ? (state.petBuilder = r.pet) : openChoice(r.pet, r.key))
const ICONS = { ok: 'check', acked: 'check', todo: 'radio_button_unchecked', unmet: 'warning', unchecked: 'help', shaky: 'link', unsupported: 'extension', 'orphan-empty': 'link_off' }
const COLORS = { ok: 'positive', acked: 'grey-5', todo: 'grey-6', unmet: 'warning', unchecked: 'warning', shaky: 'amber-3', unsupported: 'info', 'orphan-empty': 'warning' }
const showFar = ref(false)
const near = computed(() => Math.max(state.level + 1, lv.fresh || 0))
const visible = computed(() => {
  const focus = props.levelOnly || lv.focus
  if (focus) return levels().filter((l) => l === focus)
  return levels().filter((l) => l <= near.value || showFar.value)
})
const far = computed(() => levels().filter((l) => l > near.value))
const farStats = computed(() => { const s = state.slots.filter((x) => x.level > near.value); return { chosen: s.filter((x) => statusOf(x) !== 'todo').length, open: s.filter((x) => statusOf(x) === 'todo').length, bad: s.filter((x) => ['unmet', 'shaky'].includes(statusOf(x))).length } })
const byId = (id) => state.slots.find((s) => s.id === id)
function why(s) {
  const a = analysis.value[s.id]
  if (!a) return ''
  if (a.status === 'shaky') { const src = byId(a.leansOn); return `Leans on ${valNow(src)} (L${src.level}), which is flagged` }
  if (a.status === 'orphan-empty') return 'No longer granted'
  if (['unmet', 'unchecked', 'acked'].includes(a.status) && a.problems[0]) return `${a.problems[0].text}: ${a.problems[0].why}${a.problems.length > 1 ? ` (+${a.problems.length - 1})` : ''}${a.status === 'acked' ? ' · kept' : ''}`
  return ''
}
function tags(s) {
  const t = []
  if (s.imported) t.push('imported')
  if (s.unsupported) t.push('unsupported')
  if (s.grantedBy) t.push(s.orphan ? 'orphaned' : 'granted')
  const r = (s.retrains || []).filter((x) => x.at <= Math.max(state.level, s.level)).slice(-1)[0]
  if (r) t.push(`retrained at L${r.at} from ${s.value}`)
  return t
}
</script>
<template>
  <q-list dense>
    <template v-for="lvl in visible" :key="lvl">
      <q-item-label header class="text-center text-weight-bold" :class="lvl === lv.fresh ? 'text-amber-5' : 'text-primary'">Level {{ lvl }}<span v-if="lvl > state.level" class="text-grey-6"> · planned</span><q-badge v-if="lvl === lv.fresh" color="amber-8" text-color="black" class="q-ml-sm" label="New" /></q-item-label>
      <q-item v-for="s in state.slots.filter((x) => x.level === lvl)" :key="s.id" clickable v-ripple :class="[lvl > state.level ? 'text-grey-6' : '', lvl === lv.fresh && statusOf(s) === 'todo' ? 'ep-fresh' : '']" @click="state.picking = s.id">
        <q-item-section>
          <q-item-label caption>{{ s.label }}<template v-for="t in tags(s)" :key="t"> · {{ t }}</template></q-item-label>
          <q-item-label>{{ slotText(s) || 'Not selected' }}</q-item-label>
          <q-item-label v-if="why(s)" caption :class="statusOf(s) === 'acked' ? 'text-grey-6' : statusOf(s) === 'shaky' ? 'text-amber-3' : 'text-warning'" lines="2">{{ why(s) }}</q-item-label>
        </q-item-section>
        <q-item-section side><q-icon :name="ICONS[statusOf(s)]" :color="COLORS[statusOf(s)]" size="18px" /></q-item-section>
      </q-item>
      <q-item v-for="r in petRows().filter((x) => x.level === lvl)" :key="r.pet + r.key" clickable v-ripple :class="lvl > state.level ? 'text-grey-6' : ''" @click="openPet(r)">
        <q-item-section><q-item-label caption><q-icon :name="ICON[r.pet]" size="13px" :class="iconTint(r.pet)" /> {{ petName(r.pet) }} · {{ r.label.replace(/ \(.*\)$/, '') }}</q-item-label><q-item-label>{{ r.value || 'Not selected' }}</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="r.kind === 'info' ? 'info' : STATUS_ICON[r.status]" :color="r.status === 'todo' ? 'warning' : r.status === 'ok' && r.kind !== 'info' ? 'positive' : 'grey-6'" size="18px" /></q-item-section>
      </q-item>
    </template>
    <q-item v-if="!levelOnly && !lv.focus && far.length" clickable @click="showFar = !showFar">
      <q-item-section><q-item-label class="text-grey-5">{{ showFar ? 'Hide' : 'Show' }} planned levels {{ far[0] }}–{{ far[far.length - 1] }}</q-item-label>
        <q-item-label caption>{{ farStats.chosen }} chosen ahead · {{ farStats.open }} open<template v-if="farStats.bad"> · <span class="text-warning">{{ farStats.bad }} flagged</span></template></q-item-label></q-item-section>
      <q-item-section side><q-icon :name="showFar ? 'expand_less' : 'expand_more'" /></q-item-section>
    </q-item>
  </q-list>
</template>
