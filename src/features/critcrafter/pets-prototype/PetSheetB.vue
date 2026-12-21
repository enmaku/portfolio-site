<script setup>
// PROTOTYPE (#663), layout B "Switch creature": a creature switcher heads the sheet column. Picking a pet swaps the
// whole screen to it: its sheet in the centre (`part="sheet"`), its tabs on the right (`part="ref"`), its choices in the
// planner (`part="plan"`). The pet is a first-class creature with the character's layout.
import { computed, ref } from 'vue'
import { state, engine, fmt, inspect, curHp, maxHp } from '../editor-prototype/store.js'
import CondNum from '../conditions-prototype/CondNum.vue'
import CondStrip from '../conditions-prototype/CondStrip.vue'
import { hpOf } from '../conditions-prototype/condActions.js'
import PetBuildList from './PetBuildList.vue'
import { choicesFor, openChoice, petIds, ICON, iconTint, STATUS_ICON } from './pets.js'
defineProps({ part: { type: String, required: true } })
const p = computed(() => engine.value.pets.find((x) => x.id === state.petFocus))
const rows = computed(() => (p.value ? choicesFor(p.value.id) : []))
const buttons = computed(() => rows.value.filter((r) => r.kind === 'single' && !r.sub))
const levels = computed(() => [...new Set(rows.value.map((r) => r.level))].sort((a, b) => a - b))
const todo = (id) => choicesFor(id).filter((r) => r.status === 'todo').length
const tab = ref('Attacks')
const hp = computed(() => (p.value ? hpOf(p.value.sharedHp ? 'self' : p.value.id) : null))
function openHp() { state.hpWho = p.value.sharedHp ? 'self' : p.value.id; state.hpDialog = true }
const CREATURES = computed(() => [{ id: 'self', name: 'Ysolde', sub: `AC ${engine.value.byKey.ac.value} · HP ${curHp()}/${maxHp()}`, icon: 'person' }, ...petIds().map((id) => { const x = engine.value.pets.find((q) => q.id === id); return { id, name: x.name, sub: x.st ? `AC ${x.st.ac.value} · HP ${x.sharedHp ? 'shared' : hpOf(id).cur + '/' + x.hp.value}` : 'no numbers', icon: ICON[id] } })])
</script>
<template>
  <!-- The switcher: one tab per creature, each with its two most-used numbers so the others stay in view. -->
  <div v-if="part === 'switch'" class="cc-card q-pa-xs" style="max-width:540px;overflow:hidden">
    <q-tabs v-model="state.petFocus" dense no-caps align="left" outside-arrows mobile-arrows active-color="primary" indicator-color="primary">
      <q-tab v-for="c in CREATURES" :key="c.id" :name="c.id" class="q-px-sm">
        <div class="row no-wrap items-center"><q-icon :name="c.icon" size="18px" class="q-mr-xs" :class="iconTint(c.id)" /><div class="text-left"><div class="text-weight-bold" style="line-height:1.1">{{ c.name }}</div><div class="text-caption text-grey-5" style="line-height:1.1">{{ c.sub }}</div></div></div>
        <q-badge v-if="c.id !== 'self' && todo(c.id)" color="warning" text-color="black" floating>{{ todo(c.id) }}</q-badge>
      </q-tab>
    </q-tabs>
  </div>
  <template v-else-if="part === 'sheet' && p">
    <div class="cc-card">
      <div class="row items-center no-wrap q-gutter-sm">
        <div class="col cursor-pointer" @click="openChoice(p.id, 'name')"><div class="text-caption text-grey-6">{{ p.kind }} name</div><div class="text-h6">{{ p.name }}</div></div>
        <q-chip v-if="p.unsupported" dense outline color="info" icon="extension" label="Unsupported (kept as imported)" />
        <div v-else class="text-caption text-grey-5">{{ p.sub }}</div>
      </div>
      <div class="row q-gutter-xs q-my-xs"><q-btn v-for="r in buttons" :key="r.key" dense flat no-caps :color="r.status === 'todo' ? 'warning' : r.status === 'planned' ? 'grey-6' : 'primary'" :label="r.value || r.label + (r.status === 'planned' ? ' (level ' + r.level + ')' : '')" @click="openChoice(p.id, r.key)"><q-tooltip>{{ r.label }}<template v-if="r.source"> · from {{ r.source }}</template></q-tooltip></q-btn></div>
      <div v-if="p.mods" class="row no-wrap items-center q-gutter-xs">
        <div v-for="(v, a) in p.mods" :key="a" class="col text-center"><div class="text-caption text-grey-6">{{ a.toUpperCase() }}</div><div class="text-subtitle1 text-weight-bold">{{ fmt(v) }}</div></div>
        <q-separator vertical inset /><div class="col-3 text-center"><div class="text-caption text-grey-6">SPEED</div><div class="text-subtitle2">{{ p.speed }}</div></div><div class="col text-center"><div class="text-caption text-grey-6">SIZE</div><div class="text-subtitle2">{{ p.size }}</div></div>
      </div>
      <div v-else-if="p.st" class="text-caption text-grey-5">Speed {{ p.speed }} · {{ p.size }} · {{ p.senses }}</div>
      <CondStrip v-if="p.st" :who="p.id" add empty="No conditions" class="q-mt-xs" />
    </div>
    <div v-if="p.st" class="ep-vitals">
      <div class="ep-hero cc-card">
        <div class="bg-primary text-white text-center cursor-pointer q-pa-md" style="border-radius:12px;min-width:96px" @click="inspect(p.st.ac.key)"><div class="cc-label text-white">Armor class</div><div style="font-size:40px;line-height:1;font-weight:600"><CondNum :row="p.st.ac">{{ p.st.ac.value }}</CondNum></div></div>
        <div class="col cursor-pointer" style="flex:1;min-width:150px" @click="openHp">
          <div class="cc-label">{{ p.sharedHp ? "Hit points · shared with Ysolde" : 'Hit points · tap to change' }}</div>
          <div class="text-h4"><span :class="{ 'text-red-3': hp.cur === 0 }">{{ hp.cur }}</span><span class="text-h6 text-grey-4"> / <CondNum :row="p.hp">{{ p.hp.value }}</CondNum></span></div>
          <q-linear-progress :value="hp.cur / hp.max" size="10px" rounded color="blue-8" track-color="blue-grey-10" class="q-mt-xs" />
        </div>
      </div>
      <q-list dense class="cc-card q-pa-xs"><q-item v-for="k in ['fort', 'ref', 'will']" :key="k" clickable dense @click="inspect(p.st[k].key)"><q-item-section side class="ep-num"><CondNum :row="p.st[k]">{{ fmt(p.st[k].value) }}</CondNum></q-item-section><q-item-section>{{ p.st[k].label.replace(p.name + ' ', '') }}</q-item-section></q-item></q-list>
      <q-list dense class="cc-card q-pa-xs"><q-item v-for="k in ['perc', 'atk']" :key="k" clickable dense @click="inspect(p.st[k].key)"><q-item-section side class="ep-num"><CondNum :row="p.st[k]">{{ fmt(p.st[k].value) }}</CondNum></q-item-section><q-item-section>{{ p.st[k].label.replace(p.name + ' ', '') }}</q-item-section></q-item></q-list>
    </div>
    <div v-else class="cc-card text-grey-5"><q-icon name="extension" color="info" class="q-mr-xs" />A follower's stat block comes from its type, which is outside the content boundary: no numbers. Your answers are stored and exported; the imported Captain feats are kept as they were.</div>
  </template>
  <div v-else-if="part === 'ref' && p">
    <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" narrow-indicator no-caps>
      <q-tab v-for="t in ['Attacks', 'Abilities', 'Choices']" :key="t" :name="t" :label="t"><q-badge v-if="t === 'Choices' && todo(p.id)" color="warning" text-color="black" floating>{{ todo(p.id) }}</q-badge></q-tab>
    </q-tabs>
    <q-separator />
    <div class="q-pa-sm">
      <template v-if="tab === 'Attacks'">
        <div v-if="p.st && p.dmg" class="cc-card row items-center no-wrap"><div class="col text-weight-bold">{{ p.attack }}</div><q-chip dense clickable color="primary" text-color="white" @click="inspect(p.st.atk.key)">Strike&nbsp;<CondNum :row="p.st.atk">{{ fmt(p.st.atk.value) }}</CondNum></q-chip><div class="q-ml-sm">Damage {{ p.dmg }}</div></div>
        <div v-else class="text-grey-5">No Strikes.</div>
      </template>
      <template v-else-if="tab === 'Abilities'"><div v-for="[n, t] in p.abilities" :key="n" class="cc-card q-mb-sm"><b>{{ n }}</b><div class="text-grey-5">{{ t }}</div></div><div v-if="!p.abilities.length" class="text-grey-5">None listed.</div></template>
      <PetBuildList v-else :pet="p.id" />
    </div>
  </div>
  <q-list v-else-if="part === 'plan' && p" dense>
    <template v-for="lv in levels" :key="lv">
      <q-item-label header class="text-primary text-center text-weight-bold">Level {{ lv }}<span v-if="lv > state.level" class="text-grey-6"> · planned</span></q-item-label>
      <q-item v-for="r in rows.filter((x) => x.level === lv && x.kind !== 'name')" :key="r.key" clickable :class="lv > state.level ? 'text-grey-6' : ''" @click="openChoice(r.pet, r.key)">
        <q-item-section><q-item-label caption>{{ r.label }}</q-item-label><q-item-label>{{ r.value || 'Not selected' }}</q-item-label></q-item-section>
        <q-item-section side><q-icon :name="r.kind === 'info' ? 'info' : STATUS_ICON[r.status]" :color="r.status === 'todo' ? 'warning' : r.status === 'ok' ? 'positive' : 'grey-6'" size="18px" /></q-item-section>
      </q-item>
    </template>
  </q-list>
</template>
