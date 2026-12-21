<script setup>
// PROTOTYPE (#666), variant A "Strip" (the chosen direction): applied conditions as pills, the character's in the header
// and each pet's on its card. A valued condition's pill is (−| Frightened 2 |+): − at 1 removes it; one without a value is (Prone |trash). The name opens a
// menu with the rules text, what it changes now, and a red trash can. Each condition has its own colour (condColor).
// Hover a pill: the numbers it changes are outlined in its colour.
import { computed } from 'vue'
import { BY_ID } from './conditions.js'
import { state } from '../editor-prototype/store.js'
import { stepCond, removeCond } from './condActions.js'
import { shown, pillFx, hover } from './condUi.js'
import { ICON } from './condFx.js'
import CondDetail from './CondDetail.vue'
const props = defineProps({ who: { type: String, default: 'self' }, add: Boolean, empty: { type: String, default: '' } })
const list = computed(() => shown(props.who))
</script>
<template>
  <div class="row items-center q-gutter-xs">
    <span v-if="!list.length && empty" class="text-caption text-grey-6">{{ empty }}</span>
    <div v-for="s in list" :key="s.c.id + (s.c.detail || '')" class="ep-pill row no-wrap items-stretch" :style="pillFx(s).pill" @mouseenter="hover(s.c.id)" @mouseleave="hover(null)">
      <button v-if="BY_ID[s.c.id].valued" type="button" class="ep-pill__step" :aria-label="s.c.value > 1 ? `Lower ${s.label}` : `Remove ${s.label}`" @click="stepCond(who, s.c, -1)">−</button>
      <button type="button" class="ep-pill__name">
        <q-icon v-if="pillFx(s).icon" :name="ICON[s.c.id]" size="16px" class="q-mr-xs" /><b :style="pillFx(s).name">{{ s.label }}</b><span v-if="s.implied.length" class="q-ml-xs" style="font-size:11px;opacity:.8">+ {{ s.implied.join(', ') }}</span>
        <q-menu anchor="bottom left" self="top left" :offset="[0, 6]">
          <q-card style="width:360px" class="q-pa-md">
            <div class="row items-center no-wrap q-mb-sm">
              <q-icon name="circle" size="12px" class="q-mr-sm" :style="{ color: pillFx(s).pill.background && !String(pillFx(s).pill.background).includes('gradient') ? pillFx(s).pill.background : '#fff' }" />
              <div class="text-h6 col">{{ s.label }}</div>
              <q-btn flat round dense icon="delete" color="negative" v-close-popup @click="removeCond(who, s.c)"><q-tooltip>Remove</q-tooltip></q-btn>
            </div>
            <CondDetail :who="who" :c="s.c" />
          </q-card>
        </q-menu>
      </button>
      <button v-if="BY_ID[s.c.id].valued" type="button" class="ep-pill__step" :disabled="s.c.value >= BY_ID[s.c.id].max" :aria-label="`Raise ${s.label}`" @click="stepCond(who, s.c, 1)">+</button>
      <!-- A condition with no value has no stepper to remove it with: a trash can in the pill's own text colour (not red). -->
      <button v-if="!BY_ID[s.c.id].valued" type="button" class="ep-pill__trash" :aria-label="`Remove ${s.label}`" @click="removeCond(who, s.c)"><q-icon name="delete_outline" size="18px" /><q-tooltip>Remove</q-tooltip></button>
    </div>
    <q-btn v-if="add" flat dense round size="sm" icon="add" @click="state.condPicker = { who }"><q-tooltip>Add condition</q-tooltip></q-btn>
  </div>
</template>
