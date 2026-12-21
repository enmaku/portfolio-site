<script setup>
// PROTOTYPE (#666). Condition colours plus a second visual channel (CSS effects), for judging which conditions stay
// distinguishable. Open /projects/critcrafter-editor-prototype?swatches=1. Top: every effect on a sample. Then every
// condition with its suggested effects as toggles (one preselected) and the full list under More. Choices are kept in
// localStorage (PROTOTYPE key) and can be copied out.
import { ref } from 'vue'
import { useQuasar } from 'quasar'
import { CONDITIONS, COND_COLOR, DAMAGE_COLOR, condColor } from './conditions.js'
import { EFFECTS, EFFECT, ICON, SUGGEST, fxFor, fxChoice, defaultChoice } from './condFx.js'
import NumFx from './NumFx.vue'
const $q = useQuasar()
const list = [...CONDITIONS].filter((c) => !c.detail).sort((a, b) => a.name.localeCompare(b.name))
const damage = Object.keys(DAMAGE_COLOR)
const choice = fxChoice
const has = (id, e) => (choice[id] || []).includes(e)
function toggle(id, e) { choice[id] = has(id, e) ? choice[id].filter((x) => x !== e) : [...(choice[id] || []), e] }
function reset() { Object.assign(choice, defaultChoice()) }
const showAll = ref(true)
const strokeOn = ref(false)
const strokeW = ref(0.5)
const sw = () => (strokeOn.value ? strokeW.value : 0)
const sample = '#ffa726'
function copy() {
  const text = Object.entries(choice).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.map((e) => EFFECT[e].label).join(', ')}`).join('\n')
  navigator.clipboard.writeText(text).then(() => $q.notify({ message: 'Effect choices copied', timeout: 1500 }))
}
</script>
<template>
  <div class="q-pa-lg">
    <div class="row items-center q-mb-xs">
      <div class="text-h5 col">Condition colours and effects</div>
      <q-btn flat no-caps icon="content_copy" label="Copy choices" @click="copy" />
      <q-btn flat no-caps icon="restart_alt" label="Reset to suggestions" @click="reset" />
    </div>
    <div class="text-grey-5 q-mb-md">An effect is a second channel on top of the colour, for conditions whose colours sit close. Toggle the suggestions under each condition; More has every effect. Animated ones stop for anyone with reduced motion turned on.</div>

    <div class="row items-center q-gutter-md q-mb-md cc-card">
      <q-toggle v-model="strokeOn" label="Thin black stroke over the numbers" />
      <q-slider v-model="strokeW" :min="0.25" :max="2" :step="0.25" label label-always :disable="!strokeOn" style="width:220px" color="grey-5" />
      <span class="text-caption text-grey-5">{{ strokeW }}px, drawn crisp on top of blur, fade and glow</span>
    </div>

    <q-expansion-item v-model="showAll" dense header-class="text-h6 q-px-none" label="Every effect, on a sample">
      <div class="ep-swatches q-mt-sm">
        <div v-for="e in EFFECTS" :key="e.id" class="cc-card column q-gutter-xs">
          <div class="row items-center no-wrap q-gutter-sm">
            <div class="ep-pill row no-wrap items-stretch" :class="fxFor([e.id], sample).cls.pill" :style="fxFor([e.id], sample).pill">
              <button type="button" class="ep-pill__step">−</button>
              <button type="button" class="ep-pill__name"><q-icon v-if="e.id === 'icon'" name="visibility_off" size="16px" class="q-mr-xs" /><b :style="fxFor([e.id], sample).name">Sample 2</b></button>
              <button type="button" class="ep-pill__step">+</button>
            </div>
            <q-space /><div class="text-h6 text-weight-bold"><NumFx :fx="fxFor([e.id], sample).num" :stroke="sw()">+8</NumFx></div>
          </div>
          <div class="text-weight-bold">{{ e.label }}</div>
          <div class="text-caption text-grey-5">{{ e.desc }}</div>
        </div>
      </div>
    </q-expansion-item>

    <div class="text-h6 q-mt-lg q-mb-sm">Conditions</div>
    <div class="ep-swatches">
      <div v-for="c in list" :key="c.id" class="cc-card column q-gutter-sm">
        <div class="row items-center no-wrap q-gutter-sm">
          <div class="ep-pill row no-wrap items-stretch" :class="fxFor(choice[c.id] || [], condColor(c)).cls.pill" :style="fxFor(choice[c.id] || [], condColor(c)).pill">
            <button v-if="c.valued" type="button" class="ep-pill__step">−</button>
            <button type="button" class="ep-pill__name"><q-icon v-if="has(c.id, 'icon')" :name="ICON[c.id]" size="16px" class="q-mr-xs" /><b :style="fxFor(choice[c.id] || [], condColor(c)).name">{{ c.name }}{{ c.valued ? ' 2' : '' }}</b></button>
            <button v-if="c.valued" type="button" class="ep-pill__step">+</button>
          </div>
          <q-space />
          <div class="text-h6 text-weight-bold"><NumFx :fx="fxFor(choice[c.id] || [], condColor(c)).num" :stroke="sw()">+8</NumFx></div>
          <code class="text-grey-6" style="font-size:11px">{{ COND_COLOR[c.id] }}</code>
        </div>
        <div class="row items-center q-gutter-xs">
          <q-chip v-for="e in SUGGEST[c.id]?.opts || []" :key="e" dense clickable :outline="!has(c.id, e)" :style="has(c.id, e) ? { background: condColor(c), color: '#1b1b1b' } : {}" class="q-ma-none" @click="toggle(c.id, e)">{{ EFFECT[e].label }}</q-chip>
          <q-btn-dropdown dense flat no-caps size="sm" :label="`More${(choice[c.id] || []).filter((e) => !(SUGGEST[c.id]?.opts || []).includes(e)).length ? ' (' + (choice[c.id] || []).filter((e) => !(SUGGEST[c.id]?.opts || []).includes(e)).length + ')' : ''}`">
            <q-list dense style="min-width:220px">
              <q-item v-for="e in EFFECTS" :key="e.id" tag="label" dense>
                <q-item-section side><q-checkbox dense :model-value="has(c.id, e.id)" @update:model-value="toggle(c.id, e.id)" /></q-item-section>
                <q-item-section>{{ e.label }}</q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
        </div>
      </div>
    </div>

    <div class="row items-center q-mt-xl q-mb-sm q-gutter-sm">
      <div class="text-h6">Persistent damage, by damage type</div>
      <q-chip v-for="e in SUGGEST.persistent.opts" :key="e" dense clickable :outline="!has('persistent', e)" :style="has('persistent', e) ? { background: '#ff7043', color: '#1b1b1b' } : {}" @click="toggle('persistent', e)">{{ EFFECT[e].label }}</q-chip>
    </div>
    <div class="ep-swatches">
      <div v-for="t in damage" :key="t" class="cc-card row items-center no-wrap q-gutter-sm">
        <div class="ep-pill row no-wrap items-stretch" :class="fxFor(choice.persistent, DAMAGE_COLOR[t]).cls.pill" :style="fxFor(choice.persistent, DAMAGE_COLOR[t]).pill">
          <button type="button" class="ep-pill__name"><q-icon v-if="has('persistent', 'icon')" :name="ICON.persistent" size="16px" class="q-mr-xs" /><b :style="fxFor(choice.persistent, DAMAGE_COLOR[t]).name">Persistent {{ t }}</b></button>
        </div>
        <q-space /><div class="text-h6 text-weight-bold"><NumFx :fx="fxFor(choice.persistent, DAMAGE_COLOR[t]).num" :stroke="sw()">+8</NumFx></div>
        <code class="text-grey-6" style="font-size:11px">{{ DAMAGE_COLOR[t] }}</code>
      </div>
    </div>
    <div class="text-h6 q-mt-xl q-mb-sm">Overridden (no effect while another condition applies)</div>
    <div class="ep-pill row no-wrap items-stretch inline-flex" style="background:#9e9e9e;color:#1b1b1b"><button type="button" class="ep-pill__name"><b>Dazzled</b></button></div>
    <div style="height:80px" />
  </div>
</template>
