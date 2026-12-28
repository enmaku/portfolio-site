<script setup>
// #666: applied conditions as pills, the character's in the header
// and each pet's on its card. A valued condition's pill is (−| Frightened 2 |+): − at 1 removes it; one without a value is (−| Prone), where − removes it. The name opens a
// menu with the rules text, what it changes now, and a red trash can. Each condition has its own colour (condColor).
// Hover a pill: the numbers it changes are outlined in its colour.
import { computed } from 'vue'
import { BY_ID } from './conditions.js'
import { state } from '../store/index.js'
import { stepCond, removeCond } from './condActions.js'
import { shown, pillFx, hover } from './condUi.js'
import CondDetail from './CondDetail.vue'
const props = defineProps({ who: { type: String, default: 'self' }, add: Boolean, empty: { type: String, default: '' } })
const list = computed(() => shown(props.who))
</script>
<template>
  <div class="row items-center q-gutter-xs">
    <span v-if="!list.length && empty" class="text-caption text-grey-6">{{ empty }}</span>
    <div v-for="s in list" :key="s.c.id + (s.c.detail || '')" class="ep-pill row no-wrap items-stretch" :style="pillFx(s).pill" @mouseenter="hover(s.c.id)" @mouseleave="hover(null)">
      <button type="button" data-play class="ep-pill__step" :aria-label="BY_ID[s.c.id].valued && s.c.value > 1 ? `Lower ${s.label}` : `Remove ${s.label}`" @click="BY_ID[s.c.id].valued ? stepCond(who, s.c, -1) : removeCond(who, s.c)">−</button>
      <!-- Quasar toggles the menu on Enter's keyup; the click on keydown would open and close it at once. -->
      <button type="button" class="ep-pill__name" aria-haspopup="dialog" @keydown.enter.prevent>
        <b :style="pillFx(s).name">{{ s.label }}</b><span v-if="s.implied.length" class="q-ml-xs" style="font-size:11px;opacity:.8">+ {{ s.implied.join(', ') }}</span>
        <q-menu role="dialog" :aria-label="s.label" anchor="bottom left" self="top left" :offset="[0, 6]">
          <q-card style="width:360px" class="q-pa-md">
            <div class="row items-center no-wrap q-mb-sm">
              <q-icon name="circle" size="12px" class="q-mr-sm" :style="{ color: pillFx(s).pill.background && !String(pillFx(s).pill.background).includes('gradient') ? pillFx(s).pill.background : '#fff' }" />
              <div class="text-h6 col">{{ s.label }}</div>
              <q-btn data-play flat round dense icon="delete" color="negative" :aria-label="`Remove ${s.label}`" v-close-popup @click="removeCond(who, s.c)"><q-tooltip>Remove</q-tooltip></q-btn>
            </div>
            <CondDetail :who="who" :c="s.c" />
          </q-card>
        </q-menu>
      </button>
      <button v-if="BY_ID[s.c.id].valued" type="button" data-play class="ep-pill__step" :disabled="s.c.value >= (BY_ID[s.c.id].oracle ? state.curseboundMax : BY_ID[s.c.id].max)" :aria-label="`Raise ${s.label}`" @click="stepCond(who, s.c, 1)">+</button>
    </div>
    <q-btn v-if="add" data-playonly flat dense round size="sm" icon="add" aria-label="Add condition" @click="state.condPicker = { who }"><q-tooltip>Add condition</q-tooltip></q-btn>
  </div>
</template>
