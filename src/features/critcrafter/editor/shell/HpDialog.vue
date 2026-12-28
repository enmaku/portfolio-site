<script setup>
// HP entry, borrowed from the mobile viewer: Damage / Heal / Temp HP toggle, big number, keypad, Apply.
// With state.hpShield { uid, mode } it is a shield's HP instead: Damage Shield / Repair Shield (#1053).
import { ref, watch, onBeforeUnmount } from 'vue'
import { computed } from 'vue'
import { state, inspect, shown, shieldHp, changeShieldHp } from '../store/index.js'
import { applyHp, cardOf, hpOf, whoName } from '../conditions/condActions.js'
import { incomingDamage } from '../../engine/index.js'
// #666: the dialog serves the character or the companion (state.hpWho), and offers dying when HP reaches 0.
const hp = computed(() => hpOf(state.hpWho))
const mode = ref('damage'); const entry = ref('')
const shield = computed(() => {
  const g = state.hpShield && state.gear.find((x) => x.uid === state.hpShield.uid)
  return g ? { ...shieldHp(g.uid), uid: g.uid, name: shown(g) } : null
})
const MODES = computed(() => (shield.value
  ? [{ label: 'Damage Shield', value: 'damage' }, { label: 'Repair Shield', value: 'repair' }]
  : [{ label: 'Damage', value: 'damage' }, { label: healWord.value, value: 'heal' }, { label: 'Temp HP', value: 'temp' }]))
const healWord = computed(() => (cardOf(state.hpWho)?.repairOnly ? 'Repair' : 'Heal'))
// A swarm or horde: what kind of damage it was decides what of it reaches the character.
const rules = computed(() => (state.hpVia ? cardOf(state.hpVia)?.damageRules : null))
const kinds = ref([])
const offered = computed(() => (rules.value && mode.value === 'damage' ? [...rules.value.resist, ...rules.value.weak] : []))
const toggle = (k) => { kinds.value = kinds.value.includes(k) ? kinds.value.filter((x) => x !== k) : [...kinds.value, k] }
const incoming = computed(() => incomingDamage(rules.value, parseInt(entry.value || '0', 10), kinds.value))
const closed = () => { entry.value = ''; kinds.value = []; state.hpVia = null; if (state.hpShield) { state.hpShield = null; mode.value = 'damage' } }
const key = (k) => { if (k === '⌫') entry.value = entry.value.slice(0, -1); else if (entry.value.length < 3) entry.value += k }
function apply() {
  const n = parseInt(entry.value || '0', 10)
  const taken = { via: state.hpVia, kinds: kinds.value }
  entry.value = ''; state.hpDialog = false
  if (shield.value) changeShieldHp(shield.value.uid, mode.value, n)
  else applyHp(state.hpWho, mode.value, n, taken)
}
// Keyboard = the on-screen buttons: digits, Backspace, Enter (Apply), D/H/T pick the mode.
function onKey(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return
  const k = ev.key
  // A button reached with Tab keeps its own Enter.
  if (k === 'Enter' && ev.target.closest?.('button:focus-visible')) return
  if (/^[0-9]$/.test(k)) key(k)
  else if (k === 'Backspace') key('⌫')
  else if (k === 'Enter') apply()
  else if (shield.value ? /^[dr]$/i.test(k) : /^[dht]$/i.test(k)) mode.value = { d: 'damage', h: 'heal', t: 'temp', r: 'repair' }[k.toLowerCase()]
  else return
  ev.preventDefault(); ev.stopPropagation()
}
watch(() => state.hpDialog, (open) => {
  if (open && state.hpShield) mode.value = state.hpShield.mode
  if (open) window.addEventListener('keydown', onKey, true)
  else window.removeEventListener('keydown', onKey, true)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>
<template>
  <q-dialog :aria-label="shield ? 'Shield hit points' : 'Hit points'" v-model="state.hpDialog" @hide="closed">
    <q-card class="tt-dialog-card" style="width:340px">
      <q-card-section>
        <template v-if="shield">
          <div class="cc-label">Shield hit points · {{ shield.name }}</div>
          <div class="text-h5 q-mb-sm">{{ shield.hp }} / {{ shield.max }}<span class="text-caption text-grey-5"> · Hardness {{ shield.hardness }} · BT {{ shield.bt }}</span><span v-if="shield.broken" class="text-red-3"> · BROKEN</span></div>
        </template>
        <template v-else>
          <div class="row items-baseline"><div class="cc-label col">Hit points · {{ whoName(state.hpVia || state.hpWho) }}<template v-if="state.hpVia"> (yours)</template></div><q-btn flat dense no-caps size="sm" style="min-height:24px" label="Max HP breakdown" @click="state.hpDialog = false; inspect(state.hpWho === 'self' ? 'hp' : `pet:${state.hpWho}:hp`)" /></div>
          <div class="text-h5 q-mb-sm">{{ hp.cur }} / {{ hp.max }}<span v-if="hp.temp" class="text-info"> +{{ hp.temp }} temp</span></div>
        </template>
        <q-btn-toggle v-model="mode" role="group" aria-label="What to apply" no-caps unelevated spread toggle-color="primary" color="dark" :options="MODES" />
        <div v-if="offered.length" class="row q-gutter-xs q-mt-xs" role="group" aria-label="Kind of damage">
          <q-btn v-for="r in offered" :key="r.key" no-caps dense class="q-px-sm" :outline="!kinds.includes(r.key)" :color="kinds.includes(r.key) ? 'primary' : 'grey-6'" :aria-pressed="kinds.includes(r.key)" :label="r.label[0].toUpperCase() + r.label.slice(1)" @click="toggle(r.key)" />
        </div>
        <div class="text-h3 text-center q-my-sm" style="min-height:56px" role="status">{{ entry || '0' }}</div>
        <div v-if="offered.length && incoming.lines.length" class="text-center text-caption q-mb-sm" role="status">{{ incoming.lines.join(' · ') }} · you take {{ incoming.amount }}</div>
        <div class="row q-col-gutter-xs">
          <div v-for="k in ['1','2','3','4','5','6','7','8','9','⌫','0']" :key="k" class="col-4"><q-btn class="full-width cc-key" unelevated :label="k" :aria-label="k === '⌫' ? 'Backspace' : k" @click="key(k)" /></div>
          <div class="col-4"><q-btn class="full-width cc-key" unelevated color="primary" label="Apply" @click="apply" /></div>
        </div>
        <div class="text-caption text-grey-5 q-mt-sm">{{ shield ? 'Shield damage and repair are entered as the exact HP change.' : 'Damage hits temp HP first. Temp HP does not stack: highest wins.' }} Keyboard: digits, Backspace, Enter to apply, {{ shield ? 'D / R' : 'D / H / T' }} to switch mode.</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
