<script setup>
/**
 * PROTOTYPE, THROWAWAY (wayfinder ticket "What does the pet question flow look like on the phone frame?").
 * Question: how does a pet with missing choices announce it, ask, show unanswered, let you change and clear answers?
 * Three variants on one route: ?variant=A|B|C (pill at top, or arrow keys). ?pet=eidolon|familiar|companion.
 * All numbers are made up (a level 10 eidolon, a witch familiar, a companion with no questions). In-memory only;
 * nothing is stored and no function is called. Dev-only route; never shipped.
 * Decided question list (ticket "What does functional mean..."): eidolon preset, eidolon boosts one pick at a
 * time (levels 5 and 10 here), familiar Skilled skill, familiar Fast Movement Speed. Everything else is text.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import '../../features/critcrafter/components/critcrafter.css'
import CritcrafterBottomBar from '../../features/critcrafter/components/CritcrafterBottomBar.vue'

const route = useRoute()
const router = useRouter()

const VARIANTS = [
  ['A', 'Banner + guided steps'],
  ['B', 'Marked numbers'],
  ['C', 'Choices list on the card'],
]
const variant = computed(() => (VARIANTS.some(([k]) => k === route.query.variant) ? route.query.variant : 'A'))
const label = computed(() => VARIANTS.find(([k]) => k === variant.value)[1])
function setQ(q) { router.replace({ query: { ...route.query, ...q } }) }
function cycle(d) {
  const i = VARIANTS.findIndex(([k]) => k === variant.value)
  setQ({ variant: VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length][0] })
}
function onKey(e) {
  if (/INPUT|TEXTAREA/.test(e.target?.tagName) || e.target?.isContentEditable) return
  if (e.key === 'ArrowLeft') cycle(-1)
  if (e.key === 'ArrowRight') cycle(1)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

/* ---------- fake pets and in-memory answers ---------- */
const PETS = [
  { id: 'eidolon', kind: 'Eidolon', title: 'Eidolon', sub: 'Angel · level 10' },
  { id: 'familiar', kind: 'Familiar', title: 'Spider Mask (Adaze)', sub: 'Familiar · level 10' },
  { id: 'companion', kind: 'Animal companion', title: 'Giant Widow (Nyame)', sub: 'Mature Scorpion' },
]
const sel = computed(() => Math.max(0, PETS.findIndex((p) => p.id === route.query.pet)))
const pet = computed(() => PETS[sel.value])
const fresh = () => ({ preset: null, boosts: { 5: [], 10: [] }, skill: null, speed: null })
const ans = reactive({ eidolon: fresh(), familiar: fresh(), companion: fresh() })
const a = computed(() => ans[pet.value.id])
const AB = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
const SKILLS = ['Acrobatics', 'Arcana', 'Athletics', 'Crafting', 'Deception', 'Diplomacy', 'Intimidation', 'Medicine', 'Nature', 'Occultism', 'Performance', 'Religion', 'Society', 'Stealth', 'Survival', 'Thievery']
const fmt = (n) => (n >= 0 ? `+${n}` : `${n}`)

/** The function would return this list in the sheet (`questions[]`); here it is derived locally. */
function questionsOf(p) {
  const s = ans[p.id]
  const qs = []
  if (p.id === 'eidolon') {
    qs.push({
      id: 'preset', group: 'Preset', short: 'Preset', prompt: 'Which preset did you pick?',
      options: ['Brazen', 'Slinking'].map((v) => ({ v, label: v, hint: v === 'Brazen' ? 'Str 4, Dex 2' : 'Str 2, Dex 4' })),
      get: () => s.preset, set: (v) => { s.preset = v }, affects: ['ac', 'ref', 'atk'],
    })
    for (const m of [5, 10]) {
      if (m === 10 && s.boosts[5].length < 4) continue
      const picks = s.boosts[m]
      for (let i = 0; i <= Math.min(picks.length, 3); i++) {
        qs.push({
          id: `b${m}.${i}`, group: `Level ${m} boosts`, short: `Level ${m} boost ${i + 1} of 4`, milestone: m,
          prompt: `Level ${m} boost ${i + 1} of 4: which attribute?`,
          options: AB.filter((x) => !picks.some((y, j) => y === x && j !== i)).map((v) => ({ v, label: v })),
          get: () => picks[i] ?? null, set: (v) => { picks[i] = v }, affects: ['ac', 'fort', 'ref', 'will', 'perc', 'atk'],
        })
      }
    }
  }
  if (p.id === 'familiar') {
    qs.push({
      id: 'skill', group: 'Skilled', short: 'Skilled skill', prompt: 'Which skill does Skilled improve?',
      options: SKILLS.map((v) => ({ v, label: v })), get: () => s.skill, set: (v) => { s.skill = v }, affects: ['skills'],
    })
    qs.push({
      id: 'speed', group: 'Fast Movement', short: 'Fast Movement', prompt: 'Which Speed does Fast Movement raise to 40 feet?',
      options: ['Land', 'Climb', 'Fly'].map((v) => ({ v, label: v })), get: () => s.speed, set: (v) => { s.speed = v }, affects: ['speed'],
    })
  }
  return qs
}
const questions = computed(() => questionsOf(pet.value))
/** Rows for the "Your answers" list: boosts collapse to one row per level, shown as a green check when complete. */
const listRows = computed(() => {
  const out = []
  for (const q of questions.value) {
    if (q.milestone != null) {
      if (!q.id.endsWith('.0')) continue
      const n = ans.eidolon.boosts[q.milestone].length
      out.push({ id: q.id, label: `Level ${q.milestone} boosts`, done: n === 4, text: n === 4 ? null : n ? `${n} of 4` : null, check: n === 4 })
    } else out.push({ id: q.id, label: q.short, done: q.get() != null, text: q.get(), check: false })
  }
  return out
})
const open = computed(() => questions.value.filter((q) => q.get() == null))
const answered = computed(() => questions.value.filter((q) => q.get() != null))
const openFor = (key) => open.value.some((q) => q.affects.includes(key))
function clearPet() { ans[pet.value.id] = fresh() }
function clearAll() { for (const k of Object.keys(ans)) ans[k] = fresh() }

/* ---------- fake numbers ---------- */
const cells = computed(() => {
  const s = a.value
  if (pet.value.id === 'eidolon') {
    const n = (x) => [...s.boosts[5], ...s.boosts[10]].filter((y) => y === x).length
    const br = s.preset == null ? null : s.preset === 'Brazen'
    const two = (b0, b1, extra) => (br == null ? `${fmt(b0 + extra)} / ${fmt(b1 + extra)}` : fmt((br ? b0 : b1) + extra))
    return [
      { key: 'ac', label: 'AC', text: br == null ? `${28 + n('Dex')} / ${28 + n('Dex')}` : `${28 + n('Dex')}` },
      { key: 'fort', label: 'Fort', text: fmt(19 + n('Con')) },
      { key: 'ref', label: 'Ref', text: two(16, 18, n('Dex')) },
      { key: 'will', label: 'Will', text: fmt(17 + n('Wis')) },
      { key: 'perc', label: 'Perception', text: fmt(17 + n('Wis')) },
      { key: 'atk', label: 'Strike', text: two(20, 18, n('Str')) },
    ]
  }
  if (pet.value.id === 'familiar') {
    return [
      { key: 'ac', label: 'AC', text: '27' },
      { key: 'fort', label: 'Fort', text: '+15' },
      { key: 'ref', label: 'Ref', text: '+17' },
      { key: 'will', label: 'Will', text: '+19' },
      { key: 'perc', label: 'Perception', text: '+14' },
      { key: 'speed', label: 'Speed', text: s.speed == null ? '25 ft' : `${s.speed} 40 ft`, small: true },
      { key: 'skills', label: 'Skilled', text: s.skill == null ? 'Level only' : `${s.skill} ${fmt(14)}`, small: true },
    ]
  }
  return [
    { key: 'ac', label: 'AC', text: '29' },
    { key: 'fort', label: 'Fort', text: '+16' },
    { key: 'ref', label: 'Ref', text: '+18' },
    { key: 'will', label: 'Will', text: '+14' },
    { key: 'perc', label: 'Perception', text: '+14' },
    { key: 'speed', label: 'Speed', text: '30 ft', small: true },
  ]
})

/* ---------- the question sheet (one question at a time) ---------- */
const sheet = reactive({ on: false, view: 'ask', filter: null, start: null, skipped: [], total: 0, fromList: false })
const matches = (q) => (sheet.filter ? sheet.filter(q) : true)
const current = computed(() => {
  if (!sheet.on || sheet.view !== 'ask') return null
  if (sheet.start) return questions.value.find((q) => q.id === sheet.start) ?? null
  return questions.value.find((q) => q.get() == null && matches(q) && !sheet.skipped.includes(q.id)) ?? null
})
function openAsk(filter = null, start = null) {
  Object.assign(sheet, { on: true, view: 'ask', filter, start, skipped: [], fromList: false, total: open.value.filter((q) => (filter ? filter(q) : true)).length })
}
function openList() { Object.assign(sheet, { on: true, view: 'list', filter: null, start: null, skipped: [], fromList: true }) }
function pick(v) {
  const q = current.value
  q.set(v)
  const wasEdit = !!sheet.start
  sheet.start = null
  if (wasEdit && sheet.fromList) { sheet.view = 'list'; return }
  if (!current.value) sheet.on = false
}
function skip() {
  if (sheet.start) {
    sheet.start = null
    if (sheet.fromList) sheet.view = 'list'
    else sheet.on = !!current.value
    return
  }
  sheet.skipped.push(current.value.id)
  if (!current.value) sheet.on = false
}
const step = computed(() => (current.value && !sheet.start ? Math.min(sheet.total, sheet.total - open.value.filter((q) => matches(q) && !sheet.skipped.includes(q.id)).length + 1) : 0))

/* boosts: one sheet per milestone, checkboxes, pick exactly four, then Apply (owner's change after the first review) */
const draft = ref([])
watch(() => (current.value && current.value.milestone) || null, (m) => { draft.value = m ? [...ans.eidolon.boosts[m]] : [] }, { immediate: true })
function toggleDraft(x) {
  const i = draft.value.indexOf(x)
  if (i >= 0) draft.value.splice(i, 1)
  else if (draft.value.length < 4) draft.value.push(x)
}
function applyBoosts() {
  const m = current.value.milestone
  ans.eidolon.boosts[m] = AB.filter((x) => draft.value.includes(x))
  const wasEdit = !!sheet.start
  sheet.start = null
  if (wasEdit && sheet.filter == null && sheet.fromList) { sheet.view = 'list'; return }
  if (!current.value) sheet.on = false
}
function clearBoosts() {
  ans.eidolon.boosts[current.value.milestone] = []
  if (sheet.fromList) { sheet.start = null; sheet.view = 'list' } else sheet.on = false
}

const barTabs = [
  { key: 'stats', label: 'Stats', icon: 'monitor_heart' },
  { key: 'skills', label: 'Skills', icon: 'psychology' },
  { key: 'gear', label: 'Gear', icon: 'backpack' },
  { key: 'spells', label: 'Spells', icon: 'auto_awesome' },
  { key: 'actions', label: 'Actions', icon: 'bolt' },
  { key: 'pets', label: 'Pets', icon: 'pets' },
]
const tab = ref('pets')
</script>

<template>
  <q-page class="cc-proto column no-wrap">
    <div class="proto-bar row items-center no-wrap">
      <q-btn flat round dense icon="chevron_left" @click="cycle(-1)" />
      <div class="q-px-sm text-center proto-label">{{ variant }} ({{ label }})</div>
      <q-btn flat round dense icon="chevron_right" @click="cycle(1)" />
      <q-separator vertical class="q-mx-sm" />
      <q-btn flat dense no-caps size="sm" label="Reset all answers" @click="clearAll" />
    </div>

    <div class="cc-hero q-pa-md q-ma-sm">
      <div class="row items-baseline no-wrap">
        <div class="text-h6 col ellipsis">Fixture</div>
        <div class="text-caption text-grey-4">Lv 10</div>
      </div>
      <div class="text-caption text-grey-4">(master's topper, unchanged)</div>
    </div>

    <div class="cc-scroll col scroll q-px-sm q-pb-sm">
      <template v-if="tab === 'pets'">
        <div class="cc-chips row no-wrap q-mb-sm">
          <button v-for="(p, i) in PETS" :key="p.id" type="button" class="cc-chip" :class="{ on: i === sel }" @click="setQ({ pet: p.id })">
            {{ p.kind }}<span v-if="questionsOf(p).some((q) => q.get() == null)" class="cc-dot" />
          </button>
        </div>

        <div class="cc-card q-mb-sm">
          <div class="text-h6">{{ pet.title }}</div>
          <div class="text-caption text-grey-4">{{ pet.kind }} · {{ pet.sub }}</div>
        </div>

        <!-- A: banner on top; stays as a slim "Your answers · Edit" line once nothing is open -->
        <template v-if="variant === 'A' && questions.length">
          <div v-if="open.length" class="cc-card cc-banner q-mb-sm">
            <div class="text-subtitle2">Showing base values</div>
            <div class="text-caption q-mb-sm">{{ open.length }} {{ open.length === 1 ? 'question' : 'questions' }} would make this card exact. Takes a minute, remembered on this device.</div>
            <div class="row q-gutter-sm">
              <q-btn dense no-caps unelevated color="primary" label="Answer" @click="openAsk()" />
              <q-btn v-if="answered.length" dense no-caps flat label="Edit answers" @click="openList()" />
            </div>
          </div>
          <div v-else class="cc-card cc-card--tap q-mb-sm row items-center no-wrap" @click="openList()">
            <div class="col text-caption">Exact for your answers</div><div class="text-caption text-primary">Edit answers</div>
          </div>
        </template>

        <!-- numbers (shared); B marks affected numbers, A captions "base" -->
        <div class="cc-statgrid q-mb-sm">
          <div
            v-for="c in cells" :key="c.key" class="cc-card cc-statcell"
            :class="{ 'cc-marked': variant === 'B' && openFor(c.key), 'cc-card--tap': variant === 'B' && openFor(c.key) }"
            @click="variant === 'B' && openFor(c.key) && openAsk((q) => q.affects.includes(c.key))"
          >
            <div class="text-caption">{{ c.label }}<span v-if="variant === 'B' && openFor(c.key)" class="cc-q"> ?</span></div>
            <div :class="c.small ? 'text-subtitle2 text-center' : 'text-h6'">{{ c.text }}</div>
            <div v-if="variant === 'A' && openFor(c.key)" class="cc-base">base</div>
          </div>
        </div>

        <!-- C: choices list always on the card -->
        <template v-if="variant === 'C' && questions.length">
          <div class="cc-label">Your choices</div>
          <div v-for="r in listRows" :key="r.id" class="cc-card cc-card--tap q-mb-xs row items-center no-wrap" @click="openAsk(null, r.id)">
            <div class="col">{{ r.label }}</div>
            <q-icon v-if="r.check" name="check_circle" color="positive" size="22px" />
            <div v-else :class="r.done ? '' : 'cc-todo'">{{ r.text ?? 'Not answered' }}</div>
            <q-icon name="chevron_right" />
          </div>
        </template>

        <div v-if="!questions.length" class="cc-card text-caption text-grey-5">Nothing to ask for this pet: the export has every choice that changes its numbers.</div>
        <div v-else-if="answered.length" class="q-mt-sm"><q-btn flat dense no-caps color="grey-5" label="Clear answers for this pet" @click="clearPet" /></div>
      </template>
      <div v-else class="cc-card text-grey-5 q-mt-md">Other tabs omitted in this prototype. Tap Pets.</div>
    </div>

    <CritcrafterBottomBar v-model="tab" :tabs="barTabs" />

    <q-dialog v-model="sheet.on" position="bottom">
      <div class="cc-sheet q-pa-md">
        <template v-if="sheet.view === 'list'">
          <div class="text-h6 q-mb-sm">Your answers: {{ pet.kind }}</div>
          <div v-for="r in listRows" :key="r.id" class="cc-card cc-card--tap q-mb-xs row items-center no-wrap" @click="openAsk(null, r.id); sheet.view = 'ask'; sheet.fromList = true">
            <div class="col">{{ r.label }}</div>
            <q-icon v-if="r.check" name="check_circle" color="positive" size="22px" />
            <div v-else :class="r.done ? '' : 'cc-todo'">{{ r.text ?? 'Not answered' }}</div>
            <q-icon name="chevron_right" />
          </div>
          <div class="row justify-between q-mt-md">
            <q-btn flat no-caps color="grey-5" label="Clear all for this pet" @click="clearPet(); sheet.on = false" />
            <q-btn flat no-caps label="Done" v-close-popup />
          </div>
        </template>
        <template v-else-if="current && current.milestone">
          <div class="text-caption text-grey-5">{{ pet.kind }} · level {{ current.milestone }}</div>
          <div class="text-h6 q-mb-xs">Level {{ current.milestone }} attribute boosts</div>
          <div class="text-caption text-grey-5 q-mb-md">Pick four different attributes. {{ draft.length }} of 4 selected.</div>
          <div class="cc-opts">
            <button v-for="x in AB" :key="x" type="button" class="cc-opt row items-center justify-center no-wrap" :class="{ on: draft.includes(x) }" @click="toggleDraft(x)">
              {{ x }}
            </button>
          </div>
          <div class="row justify-between q-mt-md">
            <q-btn flat no-caps color="grey-5" :label="sheet.start ? 'Cancel' : 'Skip for now'" @click="skip" />
            <q-btn v-if="ans.eidolon.boosts[current.milestone].length" flat no-caps color="grey-5" label="Clear" @click="clearBoosts" />
            <q-btn unelevated no-caps color="primary" label="Apply" :disable="draft.length !== 4" @click="applyBoosts" />
          </div>
        </template>
        <template v-else-if="current">
          <div v-if="step" class="text-caption text-grey-5">Question {{ step }} of {{ sheet.total }} · {{ pet.kind }}</div>
          <div class="text-h6 q-mb-md">{{ current.prompt }}</div>
          <div class="cc-opts">
            <button v-for="o in current.options" :key="o.v" type="button" class="cc-opt" :class="{ on: current.get() === o.v }" @click="pick(o.v)">
              {{ o.label }}<span v-if="o.hint" class="text-caption text-grey-5"> {{ o.hint }}</span>
            </button>
          </div>
          <div class="row justify-between q-mt-md">
            <q-btn flat no-caps color="grey-5" :label="sheet.start ? 'Cancel' : 'Skip for now'" @click="skip" />
            <q-btn v-if="current.get() != null" flat no-caps color="grey-5" label="Clear this answer" @click="current.set(null); (current.id.startsWith('b') ? ans.eidolon.boosts[current.milestone].splice(Number(current.id.split('.')[1])) : 0); sheet.on = false" />
          </div>
        </template>
        <template v-else>
          <div class="text-h6">All set</div>
          <div class="text-caption text-grey-5">Skipped questions stay open on the card.</div>
          <q-btn flat no-caps label="Close" v-close-popup class="q-mt-md" />
        </template>
      </div>
    </q-dialog>
  </q-page>
</template>

<style scoped>
.cc-proto { min-height: 0; flex: 1 1 0; overflow: hidden; }
.cc-scroll { flex: 1 1 0; min-height: 0; overflow-y: auto; overflow-x: hidden; }
.proto-bar { position: fixed; top: 6px; left: 50%; transform: translateX(-50%); z-index: 9999; background: #111; color: #fff; border-radius: 24px; padding: 2px 10px; box-shadow: 0 2px 10px rgba(0,0,0,.6); }
.proto-label { min-width: 150px; font-size: 12px; }
.cc-chips { overflow-x: auto; gap: 8px; padding-bottom: 4px; }
.cc-chip { flex: none; min-height: 40px; padding: 0 16px; border-radius: 20px; border: 1px solid rgba(142,141,139,.5); background: var(--q-dark); color: var(--q-secondary); white-space: nowrap; font-size: 14px; position: relative; }
.cc-chip.on { background: var(--q-primary); color: #fff; border-color: var(--q-primary); }
.cc-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #f5b942; margin-left: 6px; }
.cc-statgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 8px; }
.cc-statcell { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.cc-banner { border: 1px solid #f5b942; }
.cc-base { font-size: 11px; color: #f5b942; }
.cc-marked { border: 1px dashed #f5b942; }
.cc-q { color: #f5b942; font-weight: 700; }
.cc-todo { color: #f5b942; margin-right: 4px; }
.cc-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; max-height: 50vh; overflow-y: auto; }
.cc-opt { min-height: 48px; border-radius: 10px; border: 1px solid rgba(142,141,139,.5); background: transparent; color: inherit; font-size: 16px; }
.cc-opt.on { background: var(--q-primary); border-color: var(--q-primary); color: #fff; font-weight: 600; }
</style>
