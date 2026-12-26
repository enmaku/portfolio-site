<script setup>
// AC, hit points, rests, saves, perception, initiative and DCs, then the vials and formulas of those who have any.
import { useQuasar } from 'quasar'
import CondNum from '../conditions/CondNum.vue'
import RankDot from '../plan/RankDot.vue'
import { state, engine as e, fmt, inspect, curHp, maxHp, tempHp, RESTS } from '../store/index.js'
import { restAll } from '../conditions/condActions.js'
const $q = useQuasar()
// #666: a rest also does what the rules say to conditions, all in one toast (and one undo entry).
function rest(r) { const t = restAll(r); $q.notify({ message: t.message, caption: t.caption || undefined, icon: r.icon, timeout: 6000, multiLine: true }) }
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <div class="ep-vitals">
    <div class="ep-hero cc-card"><div><button type="button" class="ep-plain text-white text-center q-pa-md" :class="e.byKey.ac.lines.some((l) => l.cond) ? 'ep-ac--cond' : 'bg-primary'" style="border-radius:12px;min-width:96px;display:block" @click="inspect('ac')"><div class="cc-label text-white">Armor class</div><div style="font-size:40px;line-height:1;font-weight:600"><CondNum :row="e.byKey.ac">{{ e.byKey.ac.value }}</CondNum></div></button></div>
    <button type="button" data-play class="ep-plain col" style="flex:1;min-width:150px" @click="state.hpWho = 'self'; state.hpDialog = true">
      <div class="cc-label">Hit points<span data-playonly> · tap to change</span></div>
      <div class="text-h4"><span :class="{ 'text-red-3': maxHp() && curHp() === 0 }">{{ curHp() }}</span><span class="text-h6 text-grey-4"> / <CondNum :row="e.byKey.hp">{{ maxHp() }}</CondNum></span><span v-if="tempHp()" class="text-subtitle1 text-info"> +{{ tempHp() }} temp</span></div>
      <q-linear-progress :value="maxHp() ? curHp() / maxHp() : 0" size="10px" rounded color="blue-8" track-color="blue-grey-10" class="q-mt-xs" aria-hidden="true" />
    </button>
    <div data-playonly class="full-width"><div class="cc-label">Rest</div><div class="row no-wrap cc-rests" role="group" aria-label="Rest"><q-btn v-for="r in RESTS" :key="r.kind" unelevated no-caps dense class="cc-step cc-rest col" :label="r.label" @click="rest(r)" /></div></div>
    </div>
    <q-list v-roving role="group" aria-label="Saves" dense class="cc-card q-pa-xs">
      <q-item v-for="k in ['save:fortitude', 'save:reflex', 'save:will']" :key="k" clickable role="button" dense @click="inspect(k)"><q-item-section avatar><RankDot :rank="e.byKey[k].rank" /></q-item-section><q-item-section side class="ep-num" :class="[e.byKey[k].lines.some((l) => l.override) ? 'text-info' : '']"><CondNum :row="e.byKey[k]">{{ fmt(e.byKey[k].value) }}</CondNum></q-item-section><q-item-section>{{ e.byKey[k].label }}</q-item-section></q-item>
    </q-list>
    <q-list v-roving role="group" aria-label="Perception, initiative and DCs" dense class="cc-card q-pa-xs">
      <q-item v-for="k in ['perception', 'initiative', 'spell-dc:class:wizard', 'spell-attack:class:wizard', 'class-dc', ...Object.keys(e.byKey).filter((x) => /^(class-dc|statistic|speed):/.test(x))].filter((x) => e.byKey[x])" :key="k" clickable role="button" dense @click="inspect(k)"><q-item-section side class="ep-num"><CondNum :row="e.byKey[k]">{{ e.byKey[k].flat ? e.byKey[k].value : fmt(e.byKey[k].value) }}</CondNum></q-item-section><q-item-section>{{ e.byKey[k].label }}</q-item-section></q-item>
    </q-list>
    <q-list v-if="e.supplies.length" role="list" aria-label="Supplies and limits" dense class="cc-card q-pa-xs" style="grid-column:1/-1">
      <q-item v-for="s in e.supplies" :key="s.label" role="listitem" dense><q-item-section side class="ep-num">{{ s.value }}</q-item-section><q-item-section>{{ s.label }}</q-item-section></q-item>
    </q-list>
  </div>
</template>
<style scoped>
/* Condition colours don't read on slate: under a condition the tile is the sheet's own dark, edged in slate. */
.ep-ac--cond { background: #1d1d1d; box-shadow: inset 0 0 0 3px var(--q-primary); }
</style>
