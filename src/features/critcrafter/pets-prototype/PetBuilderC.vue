<script setup>
// PROTOTYPE (#663), layout C's pet builder: pets down the left, the chosen pet's numbers on top (live), then every choice
// edited in place, grouped by the level it arrives at. Planned levels are dimmed but can be chosen ahead.
import { computed } from 'vue'
import { state, engine } from '../editor-prototype/store.js'
import PetStatRow from './PetStatRow.vue'
import InlineChoice from './InlineChoice.vue'
import { choicesFor, petIds, ICON, iconTint } from './pets.js'
const id = computed({ get: () => state.petBuilder, set: (v) => (state.petBuilder = v) })
const p = computed(() => engine.value.pets.find((x) => x.id === id.value))
const rows = computed(() => (id.value ? choicesFor(id.value) : []))
const levels = computed(() => [...new Set(rows.value.map((r) => r.level))].sort((a, b) => a - b))
const todo = (x) => choicesFor(x).filter((r) => r.status === 'todo').length
</script>
<template>
  <q-dialog :model-value="!!state.petBuilder" @hide="state.petBuilder = null">
    <q-card v-if="p" class="column no-wrap" style="width:1100px;max-width:95vw;height:720px;max-height:92vh">
      <q-card-section class="row items-center q-pb-sm no-wrap"><div class="text-h6 col">Pets</div><q-btn flat round dense icon="close" v-close-popup /></q-card-section>
      <q-separator />
      <div class="row col no-wrap" style="min-height:0">
        <q-list class="col-auto" style="width:220px" separator>
          <q-item v-for="x in petIds()" :key="x" clickable :active="x === id" active-class="bg-primary text-white" @click="id = x">
            <q-item-section avatar><q-icon :name="ICON[x]" :class="iconTint(x)" /></q-item-section>
            <q-item-section><q-item-label>{{ engine.pets.find((q) => q.id === x)?.name }}</q-item-label><q-item-label caption :class="x === id ? 'text-white' : ''">{{ engine.pets.find((q) => q.id === x)?.kind }}</q-item-label></q-item-section>
            <q-item-section v-if="todo(x)" side><q-badge color="warning" text-color="black">{{ todo(x) }}</q-badge></q-item-section>
          </q-item>
        </q-list>
        <q-separator vertical />
        <div class="col column no-wrap" style="min-width:0">
          <div class="q-pa-md" style="background:rgba(0,0,0,.18)">
            <div class="row items-baseline q-mb-xs"><div class="text-subtitle1 text-weight-bold">{{ p.name }}</div><div class="q-ml-sm text-grey-5">{{ p.kind }} · {{ p.sub }}</div></div>
            <PetStatRow :p="p" />
            <div v-if="p.st" class="text-caption text-grey-5 q-mt-xs">Speed {{ p.speed }} · {{ p.size }} · {{ p.senses }}<template v-if="p.dmg"> · {{ p.attack }} {{ p.dmg }}</template><template v-if="p.skilled"> · Skilled: {{ p.skilled }}</template></div>
          </div>
          <q-separator />
          <q-scroll-area class="col">
            <div class="q-pa-md">
              <template v-for="lv in levels" :key="lv">
                <div class="cc-label q-mt-sm" :class="lv > state.level ? 'text-grey-6' : 'text-primary'">Level {{ lv }}<template v-if="lv > state.level"> · planned</template></div>
                <div v-for="r in rows.filter((x) => x.level === lv)" :key="r.key" class="row no-wrap q-py-sm" :style="(lv > state.level ? 'opacity:.6;' : '') + (r.sub ? 'padding-left:24px' : '')" style="border-bottom:1px solid rgba(142,141,139,.18)">
                  <div class="col-3 q-pr-md">
                    <div class="text-weight-medium" :class="r.status === 'todo' ? 'text-warning' : ''">{{ r.label.replace(/ \(.*\)$/, '') }}<q-icon v-if="r.status === 'todo'" name="radio_button_unchecked" color="warning" size="14px" class="q-ml-xs" /></div>
                    <div class="text-caption text-grey-6">{{ r.source }}<template v-if="r.daily"> · re-chosen each day, like prepared spells</template><template v-if="r.imported && r.value && r.kind !== 'name'"> · imported</template></div>
                  </div>
                  <div class="col"><InlineChoice :r="r" /></div>
                </div>
              </template>
              <div v-if="p.unsupported" class="q-mt-md text-caption text-grey-5"><q-icon name="extension" color="info" /> {{ p.unsupported }} is outside the content boundary. The editor stores these answers and exports them; the follower has no numbers.</div>
            </div>
          </q-scroll-area>
        </div>
      </div>
    </q-card>
  </q-dialog>
</template>
