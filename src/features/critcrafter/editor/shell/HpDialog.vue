<script setup>
// HP entry, borrowed from the mobile viewer: Damage / Heal / Temp HP toggle, big number, keypad, Apply.
import { ref, watch, onBeforeUnmount } from 'vue'
import { computed } from 'vue'
import { state, inspect } from '../store/index.js'
import { applyHp, cardOf, hpOf, whoName } from '../conditions/condActions.js'
// #666: the dialog serves the character or the companion (state.hpWho), and offers dying when HP reaches 0.
const hp = computed(() => hpOf(state.hpWho))
const mode = ref('damage'); const entry = ref('')
const healWord = computed(() => (cardOf(state.hpWho)?.repairOnly ? 'Repair' : 'Heal'))
const key = (k) => { if (k === '⌫') entry.value = entry.value.slice(0, -1); else if (entry.value.length < 3) entry.value += k }
function apply() {
  const n = parseInt(entry.value || '0', 10)
  entry.value = ''; state.hpDialog = false
  applyHp(state.hpWho, mode.value, n)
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
  else if (/^[dht]$/i.test(k)) mode.value = { d: 'damage', h: 'heal', t: 'temp' }[k.toLowerCase()]
  else return
  ev.preventDefault(); ev.stopPropagation()
}
watch(() => state.hpDialog, (open) => (open ? window.addEventListener('keydown', onKey, true) : window.removeEventListener('keydown', onKey, true)))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>
<template>
  <q-dialog aria-label="Hit points" v-model="state.hpDialog" @hide="entry = ''">
    <q-card class="tt-dialog-card" style="width:340px">
      <q-card-section>
        <div class="row items-baseline"><div class="cc-label col">Hit points · {{ whoName(state.hpWho) }}</div><q-btn flat dense no-caps size="sm" style="min-height:24px" label="Max HP breakdown" @click="state.hpDialog = false; inspect(state.hpWho === 'self' ? 'hp' : `pet:${state.hpWho}:hp`)" /></div>
        <div class="text-h5 q-mb-sm">{{ hp.cur }} / {{ hp.max }}<span v-if="hp.temp" class="text-info"> +{{ hp.temp }} temp</span></div>
        <q-btn-toggle v-model="mode" role="group" aria-label="What to apply" no-caps unelevated spread toggle-color="primary" color="dark" :options="[{ label: 'Damage', value: 'damage' }, { label: healWord, value: 'heal' }, { label: 'Temp HP', value: 'temp' }]" />
        <div class="text-h3 text-center q-my-sm" style="min-height:56px" role="status">{{ entry || '0' }}</div>
        <div class="row q-col-gutter-xs">
          <div v-for="k in ['1','2','3','4','5','6','7','8','9','⌫','0']" :key="k" class="col-4"><q-btn class="full-width cc-key" unelevated :label="k" :aria-label="k === '⌫' ? 'Backspace' : k" @click="key(k)" /></div>
          <div class="col-4"><q-btn class="full-width cc-key" unelevated color="primary" label="Apply" @click="apply" /></div>
        </div>
        <div class="text-caption text-grey-5 q-mt-sm">Damage hits temp HP first. Temp HP does not stack: highest wins. Keyboard: digits, Backspace, Enter to apply, D / H / T to switch mode.</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
