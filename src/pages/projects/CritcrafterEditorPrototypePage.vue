<script setup>
/**
 * PROTOTYPE, THROWAWAY (wayfinder ticket "What does the desktop editor's layout and flow look like").
 * Rev 3: reference-first (the editor is a character reference first and a builder second, as Pathbuilder is), and built entirely
 * from Quasar components (q-layout, q-header, q-drawer, q-tabs, q-dialog, q-list, q-btn ...) because the real editor will be Quasar.
 * Three variants on one dev-only route: ?variant=A|B|C (toggle in the top strip, or arrow keys).
 * Character: ?char=levelup (default, imported to level 4, levelling to 5) | new (blank level 1) | import (full imported level 5).
 * Hand-fed illustrative data and a toy engine; nothing here is verified PF2e rules. In-memory only.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import '../../features/critcrafter/components/critcrafter.css'
import '../../features/critcrafter/editor-prototype/proto.css'
import { loadPreset, state } from '../../features/critcrafter/editor-prototype/store.js'
import VariantA from '../../features/critcrafter/editor-prototype/VariantA.vue'
import EditModDialog from '../../features/critcrafter/editor-prototype/EditModDialog.vue'
import SpellPicker from '../../features/critcrafter/editor-prototype/SpellPicker.vue'
import SlotTableDialog from '../../features/critcrafter/editor-prototype/SlotTableDialog.vue'
import { sp } from '../../features/critcrafter/editor-prototype/spells.js'
import HpDialog from '../../features/critcrafter/editor-prototype/HpDialog.vue'
import InspectorPanel from '../../features/critcrafter/editor-prototype/InspectorPanel.vue'
// #666 conditions prototype: ?cond=A|B|C picks where conditions live (A header strip + picker, B sheet card, C board tab).
import CondPicker from '../../features/critcrafter/conditions-prototype/CondPicker.vue'
import OfferDialog from '../../features/critcrafter/conditions-prototype/OfferDialog.vue'
import CondSwatches from '../../features/critcrafter/conditions-prototype/CondSwatches.vue'
// #663 pets: A (the Pets tab) is the decision; ?pets=B|C still shows the rejected layouts.
// #664 level-up and creation flow: ?lvl=A|B|C, switched from the floating bar (arrow keys too).
import StepDialog from '../../features/critcrafter/levelup-prototype/StepDialog.vue'
import RippleDialog from '../../features/critcrafter/levelup-prototype/RippleDialog.vue'
import QuickStart from '../../features/critcrafter/levelup-prototype/QuickStart.vue'
import { lv, startGuide } from '../../features/critcrafter/levelup-prototype/build.js'
// #668 gear and inventory: ?gear=A|B|C (floating bar or arrow keys). The level-up switcher is no longer mounted (A decided);
// ?lvl=B|C still works by URL.
import { gs } from '../../features/critcrafter/gear-prototype/gear.js'
import ItemPicker from '../../features/critcrafter/gear-prototype/ItemPicker.vue'
import ItemDialog from '../../features/critcrafter/gear-prototype/ItemDialog.vue'
import AttachSpells from '../../features/critcrafter/gear-prototype/AttachSpells.vue'
// #669 choices the level-up flow left out: take A (every choice is a plan step) is decided. ?ch=B|C still shows the
// rejected takes; their floating switcher (ChSwitcher.vue) is no longer mounted, and the gear bar is back.
import { cx, presetCh, startSync } from '../../features/critcrafter/choices-prototype/choices.js'
import LearnDialog from '../../features/critcrafter/choices-prototype/LearnDialog.vue'
import { syncGrants } from '../../features/critcrafter/levelup-prototype/build.js'
// #675 variant rules: take D is decided (B's per-level group with its header, plus colour-tinted rows). ?var=A|B|C still
// shows the rejected takes; their floating switcher (VarSwitcher.vue) is no longer mounted, and the gear bar is back.
// Level up and Imported start with Free Archetype and Ancestry Paragon on and picks in their slots.
import { vs } from '../../features/critcrafter/variants-prototype/variants.js'
import OffDialog from '../../features/critcrafter/variants-prototype/OffDialog.vue'
// #673 rune editing: take A (slot board) is decided. ?runes=B|C still shows the rejected takes; their floating switcher
// (RuneSwitcher.vue, with the rune demo buttons) is no longer mounted. Nor is the gear bar (owner: #668 is long decided);
// ?gear=B|C still works by URL. No floating bar is mounted now, so the arrow keys no longer cycle anything.
import RunesDialog from '../../features/critcrafter/runes-prototype/RunesDialog.vue'
import RuneSlotPicker from '../../features/critcrafter/runes-prototype/RuneSlotPicker.vue'
import TransferDialog from '../../features/critcrafter/runes-prototype/TransferDialog.vue'
import { rs } from '../../features/critcrafter/runes-prototype/runes.js'
// #695 character library: take C is decided (a Library tab holding A's library page, plus one tab per open character).
// ?lib=A|B still shows the rejected takes by URL; the floating bar keeps only the demo buttons. ?open=<id>|new is the open character (none: the library,
// in A and C); opening a character sets ?char to its toy preset. ?libdata=empty|few picks the data set.
import { lib, current, nav, setData, markChanged, save, newChar } from '../../features/critcrafter/library-prototype/library.js'
import LibraryA from '../../features/critcrafter/library-prototype/LibraryA.vue'
import LoadDialogB from '../../features/critcrafter/library-prototype/LoadDialogB.vue'
import TabStripC from '../../features/critcrafter/library-prototype/TabStripC.vue'
import LibDialogs from '../../features/critcrafter/library-prototype/LibDialogs.vue'
// #697 sign-in, account and cloud status: take A with B's red save button is decided; ?acct=B|C shows the rejected takes.
// ?user=out|google|email|unverified. Its bar replaces the library demo bar.
import { acct, setUser } from '../../features/critcrafter/account-prototype/account.js'
import TakeA from '../../features/critcrafter/account-prototype/TakeA.vue'
import TakeB from '../../features/critcrafter/account-prototype/TakeB.vue'
import TakeC from '../../features/critcrafter/account-prototype/TakeC.vue'
import AcctDialogs from '../../features/critcrafter/account-prototype/AcctDialogs.vue'
import SaveProblem from '../../features/critcrafter/account-prototype/SaveProblem.vue'
// #698 import: take B is decided (?imp=A|C shows the others); ?use=1|2|3 is how a number is matched to Pathbuilder's. Its bar replaces the account demo bar.
import { imp, applyReport } from '../../features/critcrafter/import-prototype/imp.js'
import StartA from '../../features/critcrafter/import-prototype/StartA.vue'
import ReportA from '../../features/critcrafter/import-prototype/ReportA.vue'
import ReportC from '../../features/critcrafter/import-prototype/ReportC.vue'
import ImpConfirm from '../../features/critcrafter/import-prototype/ImpConfirm.vue'
import RestoreDialog from '../../features/critcrafter/import-prototype/RestoreDialog.vue'
// #699 export, viewer link and backup: take A is decided; ?exp=B|C shows the rejected takes. ?impdemo=1 brings the import bar back.
import ImpSwitcher from '../../features/critcrafter/import-prototype/ImpSwitcher.vue'
import { exp, TAKES as EXPV } from '../../features/critcrafter/export-prototype/exp.js'
import ExpDialogs from '../../features/critcrafter/export-prototype/ExpDialogs.vue'
import PanelC from '../../features/critcrafter/export-prototype/PanelC.vue'
import ExpSwitcher from '../../features/critcrafter/export-prototype/ExpSwitcher.vue'
// #704 choosing dormant runes: take A (sockets and shelf) is decided. ?dorm=B|C|now still shows the rejected takes; ?demo=one|two|lose|abp
// runs a set-up and shows this prototype's bar instead of the library demo bar.
import { dorm, startAsking } from '../../features/critcrafter/dormancy-prototype/dorm.js'
import DormAsk from '../../features/critcrafter/dormancy-prototype/DormAsk.vue'
import DormNotice from '../../features/critcrafter/dormancy-prototype/DormNotice.vue'
import DormSwitcher from '../../features/critcrafter/dormancy-prototype/DormSwitcher.vue'
// #709 viewer links: ?ro=A|B|C is the take, ?view=ok|own|gone|newer|offline what the link leads to. Its bar replaces the account one.
import '../../features/critcrafter/view-prototype/view.css'
import { view, ro, alone, problem, isOwn, TAKES as ROV, LINKS, setLink, startLocks, askCopy, editOwn } from '../../features/critcrafter/view-prototype/view.js'
import ViewDialogs from '../../features/critcrafter/view-prototype/ViewDialogs.vue'
import ViewProblem from '../../features/critcrafter/view-prototype/ViewProblem.vue'
import ViewSwitcher from '../../features/critcrafter/view-prototype/ViewSwitcher.vue'
import { charName } from '../../features/critcrafter/choices-prototype/choices.js'
const VAR = ['A', 'B', 'C', 'D']

const route = useRoute(); const router = useRouter()
const LIBV = ['A', 'B', 'C']
watch(() => route.query.acct, (v) => { acct.take = ['A', 'B', 'C'].includes(v) ? v : 'A' }, { immediate: true })
if (route.query.user) setUser(route.query.user)
watch(() => route.query.imp, (v) => { imp.take = ['A', 'B', 'C'].includes(v) ? v : 'B' }, { immediate: true })
watch(() => route.query.exp, (v) => { Object.assign(exp, { take: EXPV[v] ? v : 'A', dlg: null, link: null, lost: null, renew: null, panel: null, picked: [] }) }, { immediate: true })
watch(() => route.query.use, (v) => { imp.use = ['1', '2', '3'].includes(v) ? v : '1' }, { immediate: true })
const libV = computed(() => (LIBV.includes(route.query.lib) ? route.query.lib : 'C'))
watch(() => route.query.ro, (v) => { view.take = ROV[v] ? v : 'A' }, { immediate: true })
watch(() => [route.query.view, route.query.of], ([v, of]) => { if (LINKS[v]) setLink(v, of) }, { immediate: true })
onBeforeUnmount(startLocks())
const openQ = computed(() => route.query.open || (LINKS[route.query.view] ? 'shared' : ''))
let loading = false
let keepNext = false // the next ?open change keeps the editor as it is (first save, Save as copy)
const begins = ref(0)
const char = computed({ get: () => (openQ.value === 'shared' ? 'import' : ['new', 'levelup', 'import'].includes(route.query.char) ? route.query.char : 'levelup'), set: (v) => setQ('char', v) })
const LVL = ['A', 'B', 'C']
const lvl = computed(() => (LVL.includes(route.query.lvl) ? route.query.lvl : 'A'))
// A new character starts the variant's creation flow: A the planner's "Start here", B the guided steps, C the quick form.
const CH = ['A', 'B', 'C']
const chV = computed(() => (CH.includes(route.query.ch) ? route.query.ch : 'A'))
const varV = computed(() => (VAR.includes(route.query.var) ? route.query.var : 'D'))
function begin() {
  loading = true; setTimeout(() => { loading = false }, 50)
  cx.variant = chV.value
  vs.variant = varV.value; vs.offDialog = null
  state.ch = presetCh(char.value)
  loadPreset(char.value)
  // #669: feats with a choice inside them. Level-up: Assurance with its skill still open. Imported: Additional Lore and Adapted Cantrip, answered.
  const sl = (id) => state.slots.find((x) => x.id === id)
  if (char.value === 'levelup') sl('sf2').value = 'Assurance'
  if (char.value === 'import') { sl('sf2').value = 'Additional Lore'; state.ch.subs['sf2:Additional Lore'] = 'Engineering Lore'; state.ch.subs['af1:Adapted Cantrip'] = 'Produce Flame' }
  syncGrants()
  // #675: Free Archetype and Ancestry Paragon on, with picks (General Training in a paragon slot grants a general feat).
  if (char.value !== 'new') {
    const imp = char.value === 'import'
    state.variants.freeArchetype = true; state.variants.ancestryParagon = true
    if (imp) state.variantsFromImport = ['freeArchetype', 'ancestryParagon']
    syncGrants()
    const put = (vals) => { for (const [id, v] of Object.entries(vals)) { const x = sl(id); if (x) { x.value = v; x.imported = imp } } }
    put({ fa2: 'Linguist Dedication', fa4: 'Spot Translate', ap1: 'Cooperative Nature', ap3: 'General Training' })
    syncGrants()
    put({ 'g:ap3': 'Incredible Initiative' })
    if (!imp) { sl('fa6').value = 'Scroll Trickster Dedication' }
    syncGrants()
  }
  state.history = []
  lv.variant = lvl.value
  if (char.value === 'new' && lvl.value === 'B') startGuide(1, { creating: true })
  if (char.value === 'new' && lvl.value === 'C') lv.quick = true
  // #695: the toy wizard takes the opened character's name.
  const e = openQ.value === 'shared' ? lib.shared : lib.openId === 'new' ? lib.draft : lib.chars.find((x) => x.id === openQ.value)
  if (e && state.ch) state.ch.details.name = e.name
  if (e?.rep) applyReport() // #698
}
watch([char, lvl, chV, varV, openQ, () => lib.shared?.name, () => imp.nonce], () => { if (keepNext) { keepNext = false; return } begin(); begins.value++ }, { immediate: true })
startSync()
onBeforeUnmount(startAsking())
const GEAR = ['A', 'B', 'C']
const gearV = computed(() => (GEAR.includes(route.query.gear) ? route.query.gear : 'A'))
watch(gearV, (v) => { gs.variant = v }, { immediate: true })
const RUNESV = ['A', 'B', 'C']
const runesV = computed(() => (RUNESV.includes(route.query.runes) ? route.query.runes : 'A'))
watch(runesV, (v) => { rs.variant = v; rs.order = [] }, { immediate: true })
watch(() => route.query.dorm, (v) => { dorm.take = ['A', 'B', 'C', 'now'].includes(v) ? v : 'A'; dorm.ask = null }, { immediate: true })
const COND = ['A', 'B', 'C']
watch(() => route.query.nums, (v) => { state.numStyle = v === 'stroke' || v === 'white' ? v : 'fill' }, { immediate: true })
watch(() => route.query.cond, (v) => { state.condVariant = COND.includes(v) ? v : 'A' }, { immediate: true })
const PETV = ['A', 'B', 'C']
watch(() => route.query.pets, (v) => { state.petVariant = PETV.includes(v) ? v : 'A'; state.petFocus = 'self' }, { immediate: true })
// #667: a number with several conditions cycles through them (E, the decision). The switcher was removed; ?multi=A|B|C|D still
// shows the rejected takes. ?load=tie|stack|pile|rainbow applies a test set.
const MULTI = ['A', 'B', 'C', 'D', 'E']
watch(() => route.query.multi, (v) => { state.multi = MULTI.includes(v) ? v : 'E' }, { immediate: true })
const c = (id, value) => ({ id, value })
const LOADS = {
  tie: [c('frightened', 2), c('sickened', 2)],
  stack: [c('off-guard'), c('frightened', 2), c('sickened', 1)],
  pile: [c('prone'), c('enfeebled', 2), c('clumsy', 1), c('drained', 2), c('stupefied', 1), c('frightened', 1)],
  // As many conditions as possible behind as many different mixes of numbers.
  rainbow: [c('frightened', 1), c('sickened', 2), c('stupefied', 3), c('clumsy', 2), c('enfeebled', 2), c('drained', 1), c('fatigued'), c('fascinated'), c('deafened'), c('unconscious'), c('prone'), c('encumbered')],
  clear: [],
}
function load(k) { const set = () => LOADS[k].map((x) => ({ ...x })); state.conds = { self: set(), companion: set(), eidolon: set(), familiar: set() } }
// After the character preset above, which clears conditions.
watch([char, () => route.query.load], ([, k]) => { if (LOADS[k]) load(k) }, { immediate: true })
const $q = useQuasar()
/* ---------- #695 character library ---------- */
if (route.query.libdata) setData(route.query.libdata)
const findE = (id) => (id === 'shared' ? lib.shared : id === 'new' ? lib.draft : lib.chars.find((x) => x.id === id))
nav.open = (id, o = {}) => {
  const e = findE(id); if (!e) return
  if (lib.variant === 'C' && !lib.openTabs.includes(id)) lib.openTabs.push(id)
  lib.openId = id
  if (o.keep) keepNext = true
  const q = { ...route.query, open: id, char: e.preset, view: undefined }
  if (id === 'shared') { q.open = undefined; q.view = view.link } // #709
  router[o.replace ? 'replace' : 'push']({ query: q })
}
nav.home = (o = {}) => {
  if (lib.variant === 'B') { // B never shows an empty editor: the most recent character, or a fresh one
    const last = [...lib.chars].filter((x) => lib.signedIn || x.where !== 'cloud').sort((a, b) => b.edited - a.edited)[0]
    if (last) nav.open(last.id, { replace: true }); else newChar()
    return
  }
  if (lib.variant === 'C' && o.closed && lib.openTabs.length) { nav.open(lib.openTabs[lib.openTabs.length - 1]); return }
  lib.openId = null
  const q = { ...route.query }; delete q.open; delete q.view
  router.push({ query: q })
}
nav.notify = (message, type) => $q.notify({ message, timeout: type === 'info' ? 4000 : 2000, position: 'top', color: type === 'info' ? 'blue-grey-8' : 'grey-9', icon: { info: 'info', lock: 'lock' }[type] || 'check' })
nav.rename = (n) => { loading = true; if (state.ch) state.ch.details.name = n; setTimeout(() => { loading = false }, 50) }
nav.meta = () => ({ name: charName() === 'Unnamed character' ? '' : charName(), level: state.level })
watch(libV, (v) => { lib.variant = v; lib.openTabs = lib.openId ? [lib.openId] : []; lib.loadOpen = false; if (!lib.openId && v === 'B') nav.home() }, { immediate: true })
watch(openQ, (v) => {
  lib.openId = findE(v) ? v : null
  if (lib.openId && lib.variant === 'C' && !lib.openTabs.includes(v)) lib.openTabs.push(v)
  if (!lib.openId && lib.variant === 'B') nav.home()
}, { immediate: true })
watch(() => lib.signedIn, (s) => { if (!s && current.value?.where === 'cloud' && !lib.dirty) { nav.notify('Signed out: the cloud character was closed'); lib.openTabs = lib.openTabs.filter((t) => t !== lib.openId); nav.home() } })
// Any edit or table-state change: Autosave saves it, otherwise it is an unsaved change.
watch(() => [state.history.length, state.future.length, state.hpCur, state.hpTemp, JSON.stringify(state.conds)], () => { if (!loading && lib.openId) markChanged() })
const onLeave = (e) => { if (lib.dirty) { e.preventDefault(); e.returnValue = '' } }
onMounted(() => window.addEventListener('beforeunload', onLeave)); onBeforeUnmount(() => window.removeEventListener('beforeunload', onLeave))
// #709 take A: your own link opens your character for editing, not a read-only view of it.
watch([isOwn, ro, () => view.take], () => { if (ro.value && isOwn.value && view.take === 'A') { editOwn({ replace: true }); nav.notify('This is your character, so it opened for editing') } }, { immediate: true })
const showEditor = computed(() => !problem.value && !!lib.openId && !!current.value)
watch(() => state.notice, (m) => { if (m) { $q.notify({ message: m, icon: 'backpack', timeout: 2200, position: 'top' }); state.notice = '' } })
function setQ(k, v) { router.replace({ query: { ...route.query, [k]: v } }) }
function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return
  if (e.key === 'Escape') { state.inspect = null }
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (ro.value) { if (!problem.value && !isOwn.value) askCopy() } else if (lib.openId) save(); return }

}
onMounted(() => window.addEventListener('keydown', onKey)); onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
<template>
  <div class="column no-wrap" style="height:100vh">
    <div class="row items-center q-px-md q-py-sm q-gutter-md no-wrap bg-amber-10 text-white">
      <div class="text-subtitle2">PROTOTYPE<span class="gt-md"> · illustrative data, toy engine</span></div><q-space />
      <div class="text-caption gt-sm">CritCrafter desktop editor, reference prototype. Opening any character shows the toy wizard with its name. Real URL would be /projects/critcrafter/{{ ro ? 'view/7f3ac21' : 'edit' }}{{ lib.openId && !ro ? '/' + lib.openId : '' }}</div>
    </div>
    <div v-if="route.query.swatches" class="col scroll"><CondSwatches /></div>
    <template v-else>
      <TabStripC v-if="libV === 'C' && !alone" />
      <SaveProblem />
      <div class="col relative-position">
        <ViewProblem v-if="problem" />
        <VariantA v-else-if="showEditor" :key="char + lvl + chV + varV + begins" />
        <!-- C (owner, #695): A's library page is the Library tab; HomeC.vue (the card home) is kept unmounted as the record. -->
        <LibraryA v-else-if="libV === 'A' || libV === 'C'" />
        <TakeC v-if="acct.take === 'C'" />
        <ReportC v-if="imp.take === 'C' && showEditor" />
      </div>
    </template>
    <LoadDialogB />
    <LibDialogs />
    <DormSwitcher v-if="route.query.demo" />
    <ImpSwitcher v-else-if="route.query.impdemo" />
    <ExpSwitcher v-else-if="route.query.expdemo" />
    <ViewSwitcher v-else />
    <ViewDialogs />
    <ExpDialogs />
    <PanelC />
    <StartA v-if="imp.take === 'A'" />
    <ReportA v-if="imp.take === 'A'" />
    <ImpConfirm />
    <RestoreDialog />
    <TakeA v-if="acct.take === 'A'" />
    <TakeB v-if="acct.take === 'B'" />
    <AcctDialogs />
    <DormNotice />
    <DormAsk v-if="dorm.ask" :key="JSON.stringify(dorm.ask)" />
    <StepDialog v-if="!ro && (state.picking || state.petChoice)" />
    <RippleDialog />
    <QuickStart />
    <OffDialog />
    <LearnDialog v-if="cx.learnFor" :key="cx.learnFor" />
    <ItemPicker v-if="gs.picker" :key="JSON.stringify(gs.picker)" />
    <ItemDialog />
    <AttachSpells />
    <RunesDialog />
    <RuneSlotPicker v-if="rs.pick" :key="JSON.stringify(rs.pick)" />
    <TransferDialog v-if="rs.transfer" :key="JSON.stringify(rs.transfer)" />
    <InspectorPanel />
    <EditModDialog />
    <SpellPicker v-if="sp.pickFor" :key="JSON.stringify(sp.pickFor)" />
    <SlotTableDialog />
    <HpDialog />
    <CondPicker />
    <OfferDialog />
  </div>
</template>
