<script setup>
// PROTOTYPE (#666), variant A "Strip": applied conditions as chips (header for the character, pet cards for pets).
// Click a chip: value stepper, rules text, what it changes, red trash can. Hover a chip: the numbers it changes light up.
import { computed } from 'vue'
import { BY_ID } from './conditions.js'
import { state } from '../editor-prototype/store.js'
import { stepCond, removeCond } from './condActions.js'
import { shown, chipColor, hover } from './condUi.js'
import CondDetail from './CondDetail.vue'
const props = defineProps({ who: { type: String, default: 'self' }, add: Boolean, empty: { type: String, default: '' } })
const list = computed(() => shown(props.who))
</script>
<template>
  <div class="row items-center q-gutter-xs">
    <span v-if="!list.length && empty" class="text-caption text-grey-6">{{ empty }}</span>
    <q-chip v-for="s in list" :key="s.c.id + (s.c.detail || '')" clickable dense :color="chipColor(s)" text-color="white" class="q-ma-none q-mr-xs" @mouseenter="hover(s.c.id)" @mouseleave="hover(null)">
      <b>{{ s.label }}</b><span v-if="s.implied.length" class="q-ml-xs text-grey-4" style="font-size:11px">+ {{ s.implied.join(', ') }}</span>
      <q-menu anchor="bottom left" self="top left" :offset="[0, 6]">
        <q-card style="width:360px" class="q-pa-md">
          <div class="row items-center no-wrap q-mb-sm">
            <div class="text-h6 col">{{ BY_ID[s.c.id].name }}</div>
            <q-btn-group v-if="BY_ID[s.c.id].valued" unelevated class="q-mr-sm"><q-btn class="cc-step" dense icon="remove" @click="stepCond(who, s.c, -1)" /><q-btn class="cc-step" dense :label="String(s.c.value)" /><q-btn class="cc-step" dense icon="add" :disable="s.c.value >= BY_ID[s.c.id].max" @click="stepCond(who, s.c, 1)" /></q-btn-group>
            <q-btn flat round dense icon="delete" color="negative" v-close-popup @click="removeCond(who, s.c)"><q-tooltip>Remove</q-tooltip></q-btn>
          </div>
          <CondDetail :who="who" :c="s.c" />
        </q-card>
      </q-menu>
    </q-chip>
    <q-btn v-if="add" flat dense round size="sm" icon="add" @click="state.condPicker = { who }"><q-tooltip>Add condition</q-tooltip></q-btn>
  </div>
</template>
