<script setup>
// The planner: every level's choices. Future levels are dimmed (planned, not yet applied).
// #664: all 20 levels are always listed, unreached ones dimmed; a level header opens that level's choices; each
// flagged row says why in one line; a row just added by a level-up is marked New.
import { computed, onMounted, ref } from 'vue'
import { state, slotText, rowAnswer, slotById, petName, lv, statusOf, firstStep, LEVELS, removePicks } from '../store/index.js'
import { choicesFor, petIds, openChoice, iconOf, iconTint, STATUS_ICON } from '../pets/pets.js'
import { RULES, ruleOfSlot, rowTint, rowRule, deleteDormant } from './variants.js' // #675
// #675: the dormant rows of a rule's group at one level (its slots and what they grant).
const groupRows = (s) => state.slots.filter((x) => x.level === s.level && rowRule(x) === ruleOfSlot(s) && statusOf(x) === 'dormant' && x.value)
import { ro } from '../viewerLink/view.js' // #709: levels and rows with nothing chosen are left out
// #663: the planner also lists each pet's choices at their level.
const petRows = () => petIds().flatMap((id) => choicesFor(id).filter((r) => r.kind !== 'name' && !r.sub))
const openPet = (r) => openChoice(r.pet, r.key)
const ICONS = { ok: 'check', acked: 'check', todo: 'radio_button_unchecked', unmet: 'warning', unchecked: 'help', shaky: 'link', unsupported: 'extension', dormant: 'bedtime' }
const COLORS = { ok: 'positive', acked: 'grey-5', todo: 'grey-6', unmet: 'warning', unchecked: 'warning', shaky: 'warning', unsupported: 'info', dormant: 'grey-6' }
// #675: a small header above each rule's group of extra slots at a level.
function groupHead(s) {
  const k = ruleOfSlot(s); if (!k) return null
  const at = state.slots.filter((x) => x.level === s.level)
  const prev = at[at.indexOf(s) - 1]
  return prev && ruleOfSlot(prev) === k ? null : RULES[k]
}
const visible = computed(() => (ro.value ? LEVELS.filter((l) => rowsAt(l).length) : LEVELS))
// Most levels have no choices until there is a class: their button opens the class step.
const empty = (l) => !rowsAt(l).length && !petRows().some((r) => r.level === l)
const rowsAt = (l) => state.slots.filter((x) => x.level === l && (!ro.value || (slotText(x) && statusOf(x) !== 'dormant')))
const laidOut = ref(false) // a tooltip shown before the drawer settles lands on top of its button
onMounted(() => setTimeout(() => { laidOut.value = true }, 500))
const blank = computed(() => state.slots.every((s) => statusOf(s) === 'todo'))
function openLevel(l) { if (ro.value) return; // at the first unfinished step; a finished (or blank) level opens at its beginning
  const pets = petRows().filter((x) => x.level === l)
  const s = firstStep(l)
  const r = pets.find((x) => x.status === 'todo') || (!s && pets[0])
  if (s && (statusOf(s) === 'todo' || !r)) state.picking = s.id
  else if (r) openPet(r)
  else state.picking = slotById('class').id
}
const byId = (id) => state.slots.find((s) => s.id === id)
// #669: a row owned by another (a choice inside a feat, a slot a feat grants) is indented under its owner, one step per
// level of nesting, but only when it sits right under the owner or the owner's other rows; otherwise it stays flush.
function depth(s) {
  const own = s.grantedBy
  if (!own) return 0
  const i = state.slots.indexOf(s)
  for (let j = i - 1; j >= 0; j--) {
    const p = state.slots[j]
    if (p.id === own) return depth(p) + 1
    let o = p; while (o && o.grantedBy && o.grantedBy !== own) o = byId(o.grantedBy)
    if (!o || o.grantedBy !== own) return 0
  }
  return 0
}
function why(s) {
  if (s.status === 'dormant') return s.offBy ? `Dormant: ${RULES[s.offBy].name} is off. Not counted.` : 'Dormant: granted by a dormant pick. Not counted.'
  const [first] = s.problems
  if (!first || !['unmet', 'unchecked', 'shaky', 'acked'].includes(s.status)) return ''
  return `${first.text}: ${first.why}${s.problems.length > 1 ? ` (+${s.problems.length - 1})` : ''}${s.status === 'acked' ? ' · kept' : ''}`
}
// What a screen reader hears for a row: the choice, its answer (unfinished, while more is still to choose: #855), its tags
// and the reason for its status icon.
const say = (s) => [`${s.label}: ${rowAnswer(s, ro.value)}`, ...tags(s), ro.value ? '' : why(s)].filter(Boolean).join(', ')
function tags(s) {
  const t = []
  if (ro.value) return t // #709
  if (s.guessed) t.push('guessed') // #698
  else if (s.imported) t.push('imported')
  if (s.unsupported) t.push('unsupported')
  if (s.grantedBy && !['sub', 'langs'].includes(s.kind)) t.push(s.orphan ? 'no longer granted' : 'granted')
  return t
}
import HitButton from '../a11y/HitButton.vue'
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-list v-roving role="group" aria-label="Plan" dense class="ep-plan">
    <template v-for="lvl in visible" :key="lvl">
      <div class="q-px-sm q-pt-sm q-pb-xs">
        <q-btn unelevated no-caps data-row class="full-width" :color="lvl > state.level ? 'grey-10' : 'primary'" :text-color="lvl === lv.fresh ? 'amber-3' : lvl > state.level ? 'grey-5' : 'white'" :icon-right="ro ? undefined : 'chevron_right'" :label="'Level ' + lvl" :aria-label="empty(lvl) ? `Level ${lvl}: choose a class first` : undefined" @click="openLevel(lvl)">
          <q-tooltip v-if="empty(lvl)">Choose a class first</q-tooltip>
          <q-badge v-if="lvl === lv.fresh" color="amber-8" text-color="black" floating label="New" />
          <q-tooltip v-if="lvl === 1 && laidOut && blank && !state.picking && !state.petChoice" :model-value="true" no-parent-event anchor="center right" self="center left" :offset="[12, 0]" class="ep-begin bg-amber-8 text-black text-body2 text-weight-bold">Click here to begin</q-tooltip>
        </q-btn>
      </div>
      <template v-for="s in rowsAt(lvl)" :key="s.id">
      <div v-if="groupHead(s)" class="row items-center no-wrap q-px-md q-pt-xs text-caption text-weight-bold" :class="{ 'ep-unreached': lvl > state.level }" :style="{ color: groupHead(s).color }">
        <span class="row items-center no-wrap" :class="{ 'ep-struck': !state.variants[ruleOfSlot(s)] }"><q-icon :name="groupHead(s).icon" size="14px" class="q-mr-xs" />{{ groupHead(s).name }}</span>
        <span v-if="!state.variants[ruleOfSlot(s)]" class="text-grey-6 text-weight-regular q-ml-xs">· off</span>
        <q-space />
        <q-btn v-if="!state.variants[ruleOfSlot(s)] && groupRows(s).length" data-row flat round dense data-edit size="sm" icon="delete" color="negative" :aria-label="`Delete the dormant ${groupHead(s).name} picks at level ${lvl}`" @click.stop="deleteDormant(groupRows(s))"><q-tooltip>Delete {{ groupRows(s).length > 1 ? `these ${groupRows(s).length} dormant picks` : 'this dormant pick' }} at level {{ lvl }}</q-tooltip></q-btn>
      </div>
      <q-item clickable v-ripple role="group" tabindex="-1" class="ep-hitcard" :class="[depth(s) ? 'ep-nested' : '', lvl > state.level ? 'ep-unreached' : '', lvl === lv.fresh && statusOf(s) === 'todo' ? 'ep-fresh' : '', statusOf(s) === 'dormant' ? 'ep-dormant' : '']" :data-plan-row="s.id" @click="state.picking = s.id" :style="{ ...(depth(s) ? { '--ep-depth': depth(s) } : {}), ...(rowTint(s, statusOf(s) === 'dormant') || {}) }">
        <q-item-section>
          <q-item-label caption>{{ s.label }}<template v-for="t in tags(s)" :key="t"> · {{ t }}</template></q-item-label>
          <q-item-label :style="statusOf(s) === 'dormant' ? 'text-decoration:line-through' : ''"><HitButton :aria-label="say(s)" style="text-decoration:inherit">{{ slotText(s) || 'Not selected' }}</HitButton></q-item-label>
          <q-item-label v-if="!ro && why(s)" caption :class="['acked', 'dormant'].includes(statusOf(s)) ? 'text-grey-6' : 'text-warning'" lines="2">{{ why(s) }}</q-item-label>
        </q-item-section>
        <q-item-section v-if="statusOf(s) === 'dormant' && s.value" side style="opacity:1"><q-btn flat round dense data-edit size="sm" icon="delete" color="negative" :aria-label="`Delete ${s.value}`" @click.stop="deleteDormant([s])"><q-tooltip>Delete {{ s.value }}</q-tooltip></q-btn></q-item-section>
        <q-item-section v-else-if="s.unsupported && !ro" side><div class="row items-center no-wrap"><q-icon name="extension" color="info" size="18px" /><q-btn flat round dense data-edit size="sm" icon="delete" color="negative" :aria-label="`Delete ${s.unsupported}`" @click.stop="removePicks([s])"><q-tooltip>Delete {{ s.unsupported }}</q-tooltip></q-btn></div></q-item-section>
        <q-item-section v-else side><q-icon v-if="!ro" :name="ICONS[statusOf(s)]" :color="COLORS[statusOf(s)]" size="18px" /></q-item-section>
      </q-item>
      </template>
      <q-item v-for="r in petRows().filter((x) => x.level === lvl && (!ro || x.value))" :key="r.pet + r.key" clickable v-ripple role="button" :class="{ 'ep-unreached': lvl > state.level }" @click="openPet(r)">
        <q-item-section><q-item-label caption><q-icon :name="iconOf(r.pet)" size="13px" :class="iconTint(r.pet)" /> {{ petName(r.pet) }} · {{ r.label.replace(/ \(.*\)$/, '') }}</q-item-label><q-item-label>{{ r.value || 'Not selected' }}</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="r.kind === 'info' ? 'info' : STATUS_ICON[r.status]" :color="r.status === 'todo' ? 'warning' : r.status === 'ok' && r.kind !== 'info' ? 'positive' : 'grey-6'" size="18px" /></q-item-section>
      </q-item>
    </template>
  </q-list>
</template>
