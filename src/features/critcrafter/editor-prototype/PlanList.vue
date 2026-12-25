<script setup>
// The planner: every level's choices. Future levels are dimmed (planned, not yet applied).
// #664: all 20 levels are always listed, unreached ones dimmed; a level header opens that level's choices; each
// flagged row says why in one line (the chain); a row just added by a level-up is marked New; retrains show their history.
import { computed, onMounted, ref } from 'vue'
import { state, slotText, petName } from './store.js'
import { choicesFor, petIds, openChoice, ICON, iconTint, STATUS_ICON } from '../pets-prototype/pets.js'
import { lv, analysis, statusOf, valNow } from '../levelup-prototype/build.js'
import { cx, subDef, subVal } from '../choices-prototype/choices.js' // #669
import { vs, RULES, ruleOfSlot, rowTint, rowRule, deleteDormant } from '../variants-prototype/variants.js' // #675
// #675 takes B and D: the dormant rows of a rule's group at one level (its slots and what they grant).
const groupRows = (s) => state.slots.filter((x) => x.level === s.level && rowRule(x) === ruleOfSlot(s) && statusOf(x) === 'dormant' && x.value)
import { ro, gone } from '../view-prototype/view.js' // #709: levels and rows with nothing chosen are left out
const props = defineProps({ levelOnly: { type: Number, default: 0 } })
// #663: in layouts A and C the planner also lists each pet's choices at their level (B gives each pet its own plan).
const petRows = () => (state.petVariant === 'B' ? [] : petIds().flatMap((id) => choicesFor(id).filter((r) => r.kind !== 'name' && !r.sub)))
const levels = () => [...new Set([...state.slots.map((s) => s.level), ...petRows().map((r) => r.level)])].sort((a, b) => a - b)
const openPet = (r) => (state.petVariant === 'C' ? (state.petBuilder = r.pet) : openChoice(r.pet, r.key))
const ICONS = { ok: 'check', acked: 'check', todo: 'radio_button_unchecked', unmet: 'warning', unchecked: 'help', shaky: 'link', unsupported: 'extension', 'orphan-empty': 'link_off', dormant: 'bedtime' }
const COLORS = { ok: 'positive', acked: 'grey-5', todo: 'grey-6', unmet: 'warning', unchecked: 'warning', shaky: 'amber-3', unsupported: 'info', 'orphan-empty': 'warning', dormant: 'grey-6' }
// #675 take B: a small header above each rule's group of extra slots at a level.
function groupHead(s) {
  if (!['B', 'D'].includes(vs.variant)) return null
  const k = ruleOfSlot(s); if (!k) return null
  const at = state.slots.filter((x) => x.level === s.level)
  const prev = at[at.indexOf(s) - 1]
  return prev && ruleOfSlot(prev) === k ? null : RULES[k]
}
const visible = computed(() => {
  const focus = props.levelOnly || lv.focus
  if (gone.value) return levels().filter((l) => rowsAt(l).length)
  return focus ? levels().filter((l) => l === focus) : levels()
})
const rowsAt = (l) => state.slots.filter((x) => x.level === l && (!gone.value || x.value || (x.kind !== 'feat' && slotText(x))))
const laidOut = ref(false) // a tooltip shown before the drawer settles lands on top of its button
onMounted(() => setTimeout(() => { laidOut.value = true }, 500))
const blank = computed(() => state.slots.every((s) => statusOf(s) === 'todo'))
function openLevel(l) { if (ro.value) return; // at the first unfinished step; a finished (or blank) level opens at its beginning
  const slots = state.slots.filter((x) => x.level === l)
  const pets = petRows().filter((x) => x.level === l)
  const s = slots.find((x) => statusOf(x) === 'todo')
  const r = !s && pets.find((x) => x.status === 'todo')
  if (s) state.picking = s.id
  else if (r) openPet(r)
  else if (slots[0]) state.picking = slots[0].id
  else if (pets[0]) openPet(pets[0])
}
const byId = (id) => state.slots.find((s) => s.id === id)
// #669: a row owned by another (a choice inside a feat, a slot a feat grants) is indented under its owner, one step per
// level of nesting, but only when it sits right under the owner or the owner's other rows; otherwise it stays flush.
// #675 take C: a variant slot is owned by its sibling slot (nestUnder) for indenting only.
const ownerOf = (x) => x.grantedBy || x.nestUnder
function depth(s) {
  const own = ownerOf(s)
  if (!own) return 0
  const i = state.slots.indexOf(s)
  for (let j = i - 1; j >= 0; j--) {
    const p = state.slots[j]
    if (p.id === own) return depth(p) + 1
    let o = p; while (o && ownerOf(o) && ownerOf(o) !== own) o = byId(ownerOf(o))
    if (!o || ownerOf(o) !== own) return 0
  }
  return 0
}
function why(s) {
  const a = analysis.value[s.id]
  if (!a) return ''
  if (a.status === 'shaky') { const src = byId(a.leansOn); return `Leans on ${valNow(src)} (L${src.level}), which is flagged` }
  if (a.status === 'orphan-empty') return 'No longer granted'
  if (a.status === 'dormant') return s.offBy ? `Dormant: ${RULES[s.offBy].name} is off. Not counted.` : 'Dormant: granted by a dormant pick. Not counted.'
  if (['unmet', 'unchecked', 'acked'].includes(a.status) && a.problems[0]) return `${a.problems[0].text}: ${a.problems[0].why}${a.problems.length > 1 ? ` (+${a.problems.length - 1})` : ''}${a.status === 'acked' ? ' · kept' : ''}`
  return ''
}
function tags(s) {
  const t = []
  if (gone.value) return t // #709
  if (s.guessed) t.push('guessed') // #698
  else if (s.imported) t.push('imported')
  if (s.unsupported) t.push('unsupported')
  if (s.grantedBy && s.kind !== 'sub') t.push(s.orphan ? 'orphaned' : 'granted')
  const r = (s.retrains || []).filter((x) => x.at <= Math.max(state.level, s.level)).slice(-1)[0]
  if (r) t.push(`retrained at L${r.at} from ${s.value}`)
  return t
}
</script>
<template>
  <q-list dense class="ep-plan">
    <template v-for="lvl in visible" :key="lvl">
      <div class="q-px-sm q-pt-sm q-pb-xs">
        <q-btn unelevated no-caps class="full-width" :color="lvl > state.level ? 'grey-10' : 'primary'" :text-color="lvl === lv.fresh ? 'amber-5' : lvl > state.level ? 'grey-5' : 'white'" :icon-right="ro ? undefined : 'chevron_right'" :label="'Level ' + lvl" @click="openLevel(lvl)">
          <q-badge v-if="lvl === lv.fresh" color="amber-8" text-color="black" floating label="New" />
          <q-tooltip v-if="lvl === 1 && laidOut && blank && !state.picking && !state.petChoice && !lv.quick" :model-value="true" no-parent-event anchor="center right" self="center left" :offset="[12, 0]" class="ep-begin bg-amber-8 text-black text-body2 text-weight-bold">Click here to begin</q-tooltip>
        </q-btn>
      </div>
      <template v-for="s in rowsAt(lvl)" :key="s.id">
      <div v-if="groupHead(s)" class="row items-center no-wrap q-px-md q-pt-xs text-caption text-weight-bold" :class="{ 'ep-unreached': lvl > state.level }" :style="{ color: groupHead(s).color }">
        <span class="row items-center no-wrap" :class="{ 'ep-struck': !state.variants[ruleOfSlot(s)] }"><q-icon :name="groupHead(s).icon" size="14px" class="q-mr-xs" />{{ groupHead(s).name }}</span>
        <span v-if="!state.variants[ruleOfSlot(s)]" class="text-grey-6 text-weight-regular q-ml-xs">· off</span>
        <q-space />
        <q-btn v-if="!state.variants[ruleOfSlot(s)] && groupRows(s).length" flat round dense data-edit size="sm" icon="delete" color="negative" :aria-label="`Delete the dormant ${groupHead(s).name} picks at level ${lvl}`" @click.stop="deleteDormant(groupRows(s))"><q-tooltip>Delete {{ groupRows(s).length > 1 ? `these ${groupRows(s).length} dormant picks` : 'this dormant pick' }} at level {{ lvl }}</q-tooltip></q-btn>
      </div>
      <q-item clickable v-ripple :class="[depth(s) ? 'ep-nested' : '', lvl > state.level ? 'ep-unreached' : '', lvl === lv.fresh && statusOf(s) === 'todo' ? 'ep-fresh' : '', statusOf(s) === 'dormant' ? 'ep-dormant' : '']" :data-plan-row="s.id" @click="state.picking = s.id" :style="{ ...(depth(s) ? { '--ep-depth': depth(s) } : {}), ...(rowTint(s, statusOf(s) === 'dormant') || {}) }">
        <q-item-section>
          <q-item-label caption><q-icon v-if="ruleOfSlot(s) && ['A', 'C'].includes(vs.variant)" :name="RULES[ruleOfSlot(s)].icon" size="13px" :style="{ color: RULES[ruleOfSlot(s)].color }" class="q-mr-xs" />{{ s.label }}<template v-for="t in tags(s)" :key="t"> · {{ t }}</template></q-item-label>
          <q-item-label :style="statusOf(s) === 'dormant' ? 'text-decoration:line-through' : ''">{{ slotText(s) || 'Not selected' }}</q-item-label>
          <q-item-label v-if="cx.variant === 'C' && subDef(s) && !subVal(s)" caption class="text-amber-4">Choose a {{ subDef(s).label.toLowerCase() }} on the Feats tab</q-item-label>
          <q-item-label v-if="cx.variant === 'B' && subDef(s) && !subVal(s)" caption class="text-warning">Choose a {{ subDef(s).label.toLowerCase() }}</q-item-label>
          <q-item-label v-if="!gone && why(s)" caption :class="['acked', 'dormant'].includes(statusOf(s)) ? 'text-grey-6' : statusOf(s) === 'shaky' ? 'text-amber-3' : 'text-warning'" lines="2">{{ why(s) }}</q-item-label>
        </q-item-section>
        <q-item-section v-if="statusOf(s) === 'dormant' && s.value" side style="opacity:1"><q-btn flat round dense data-edit size="sm" icon="delete" color="negative" :aria-label="`Delete ${s.value}`" @click.stop="deleteDormant([s])"><q-tooltip>Delete {{ s.value }}</q-tooltip></q-btn></q-item-section>
        <q-item-section v-else side><q-icon v-if="!gone" :name="ICONS[statusOf(s)]" :color="COLORS[statusOf(s)]" size="18px" /></q-item-section>
      </q-item>
      </template>
      <q-item v-for="r in petRows().filter((x) => x.level === lvl && (!gone || x.value))" :key="r.pet + r.key" clickable v-ripple :class="{ 'ep-unreached': lvl > state.level }" @click="openPet(r)">
        <q-item-section><q-item-label caption><q-icon :name="ICON[r.pet]" size="13px" :class="iconTint(r.pet)" /> {{ petName(r.pet) }} · {{ r.label.replace(/ \(.*\)$/, '') }}</q-item-label><q-item-label>{{ r.value || 'Not selected' }}</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="r.kind === 'info' ? 'info' : STATUS_ICON[r.status]" :color="r.status === 'todo' ? 'warning' : r.status === 'ok' && r.kind !== 'info' ? 'positive' : 'grey-6'" size="18px" /></q-item-section>
      </q-item>
    </template>
  </q-list>
</template>
