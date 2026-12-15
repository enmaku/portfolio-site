<script setup>
// HP entry, borrowed from the mobile viewer: Damage / Heal / Temp HP toggle, big number, keypad, Apply.
import { ref } from 'vue'
import { state, curHp, maxHp, hpDamage, hpHeal, hpSetTemp, inspect } from './store.js'
const mode = ref('damage'); const entry = ref('')
const key = (k) => { if (k === '⌫') entry.value = entry.value.slice(0, -1); else if (entry.value.length < 3) entry.value += k }
function apply() {
  const n = parseInt(entry.value || '0', 10)
  if (mode.value === 'damage') hpDamage(n); else if (mode.value === 'heal') hpHeal(n); else hpSetTemp(n)
  entry.value = ''; state.hpDialog = false
}
</script>
<template>
  <q-dialog v-model="state.hpDialog" @hide="entry = ''">
    <q-card class="tt-dialog-card" style="width:340px">
      <q-card-section>
        <div class="row items-baseline"><div class="cc-label col">Hit points</div><q-btn flat dense no-caps size="sm" label="Max HP breakdown" @click="state.hpDialog = false; inspect('hp')" /></div>
        <div class="text-h5 q-mb-sm">{{ curHp() }} / {{ maxHp() }}<span v-if="state.hpTemp" class="text-info"> +{{ state.hpTemp }} temp</span></div>
        <q-btn-toggle v-model="mode" no-caps unelevated spread toggle-color="primary" color="dark" :options="[{ label: 'Damage', value: 'damage' }, { label: 'Heal', value: 'heal' }, { label: 'Temp HP', value: 'temp' }]" />
        <div class="text-h3 text-center q-my-sm" style="min-height:56px">{{ entry || '0' }}</div>
        <div class="row q-col-gutter-xs">
          <div v-for="k in ['1','2','3','4','5','6','7','8','9','⌫','0']" :key="k" class="col-4"><q-btn class="full-width cc-key" unelevated :label="k" @click="key(k)" /></div>
          <div class="col-4"><q-btn class="full-width cc-key" unelevated color="primary" label="Apply" @click="apply" /></div>
        </div>
        <div class="text-caption text-grey-5 q-mt-sm">Damage hits temp HP first. Temp HP does not stack: highest wins.</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
