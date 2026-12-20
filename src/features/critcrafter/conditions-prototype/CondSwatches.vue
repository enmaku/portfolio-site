<script setup>
// PROTOTYPE (#666). Every condition's pill in its colour, with a sample number in the same colour, for judging the
// palette. Open /projects/critcrafter-editor-prototype?swatches=1. Same pill markup and CSS as CondStrip.
import { CONDITIONS, BY_ID, COND_COLOR, DAMAGE_COLOR, condColor } from './conditions.js'
import { strokeStyle, whiteStrokeStyle } from './condUi.js'
const list = [...CONDITIONS].filter((c) => !c.detail).sort((a, b) => a.name.localeCompare(b.name))
const damage = Object.keys(DAMAGE_COLOR)
</script>
<template>
  <div class="q-pa-lg">
    <div class="text-h5 q-mb-xs">Condition colours</div>
    <div class="text-grey-5 q-mb-lg">Each pill as it shows in the header strip (valued ones at 2), then a number in its colour, with a coloured outline instead, and in its colour with a white outline, and the hex value.</div>
    <div class="ep-swatches">
      <div v-for="c in list" :key="c.id" class="cc-card row items-center no-wrap q-gutter-sm">
        <div class="ep-pill row no-wrap items-stretch" :style="{ background: condColor(c) }">
          <button v-if="c.valued" type="button" class="ep-pill__step">−</button>
          <button type="button" class="ep-pill__name"><b>{{ c.name }}{{ c.valued ? ' 2' : '' }}</b></button>
          <button v-if="c.valued" type="button" class="ep-pill__step">+</button>
        </div>
        <q-space />
        <div class="text-h6 text-weight-bold" :style="{ color: condColor(c) }">+8</div>
        <div class="text-h6 text-weight-bold" :style="strokeStyle(condColor(c))">+8</div>
        <div class="text-h6 text-weight-bold" :style="whiteStrokeStyle(condColor(c))">+8</div>
        <code class="text-grey-6" style="font-size:11px">{{ COND_COLOR[c.id] }}</code>
      </div>
    </div>
    <div class="text-h6 q-mt-xl q-mb-sm">{{ BY_ID.persistent.name }}, by damage type</div>
    <div class="ep-swatches">
      <div v-for="t in damage" :key="t" class="cc-card row items-center no-wrap q-gutter-sm" style="min-width:0">
        <div class="ep-pill row no-wrap items-stretch" :style="{ background: condColor({ id: 'persistent', detail: '1d6 ' + t }) }">
          <button type="button" class="ep-pill__name"><b>Persistent {{ t }}</b></button>
        </div>
        <q-space /><code class="text-grey-6" style="font-size:11px">{{ DAMAGE_COLOR[t] }}</code>
      </div>
    </div>
    <div class="text-h6 q-mt-xl q-mb-sm">Overridden (no effect while another condition applies)</div>
    <div class="ep-pill row no-wrap items-stretch inline-flex" style="background:#616161"><button type="button" class="ep-pill__name"><b>Dazzled</b></button></div>
  </div>
</template>
