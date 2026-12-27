<script setup>
// Click-any-number breakdown. Editing a modifier is the pencil icon on the stat itself.
import { computed } from 'vue'
import { state, engine, fmt, totalText, editMod, setModifier } from '../store/index.js'
import { items, matchPb } from '../importing/imp.js' // #698
import CondNum from '../conditions/CondNum.vue'
import { ro } from '../viewerLink/view.js' // #709
// #698: the import's difference on this stat, and removing a custom modifier from its own line.
const diff = computed(() => items.value.find((i) => i.group === 'differ' && i.stat === state.inspect) || null)
function dropMod() { if (diff.value?.on) matchPb(diff.value, false); else setModifier(state.inspect, 0, row.value.label) }
// A Strike's damage takes a modifier of its own.
const damage = computed(() => engine.value.byKey[row.value?.dmgKey])
const edit = (key) => { editMod(key); state.inspect = null }
const row = computed(() => engine.value.byKey[state.inspect])
</script>
<template>
  <q-dialog :aria-label="row ? `${row.label} breakdown` : 'Breakdown'" :model-value="!!row" seamless position="right" @hide="state.inspect = null">
    <q-card v-if="row" style="width:340px" bordered flat class="q-ma-md">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-subtitle1 col">{{ row.label }} <b class="text-primary q-ml-xs"><CondNum :row="row">{{ row.value }}</CondNum></b></div>
        <q-btn flat round dense icon="close" aria-label="Close" v-close-popup />
      </q-card-section>
      <q-card-section class="q-pt-sm">
        <!-- #666: condition lines in red with their bonus type; a penalty that doesn't stack is struck through and not summed; situational lines are listed apart. -->
        <div v-for="(l, i) in row.lines" :key="i" class="row no-wrap items-baseline" :class="[l.override ? 'text-info' : '', l.struck ? 'text-grey-7' : '']" :style="l.cond && !l.struck ? { color: l.color } : {}">
          <span class="ep-num" :style="l.struck ? 'text-decoration:line-through' : ''">{{ fmt(l.v) }}</span>
          <!-- #883: the type and the "doesn't stack" note are words in the label's sentence, so they stay inside its span; as flex children they wrapped beside it as a second column. -->
          <span class="q-ml-sm" :class="l.cond ? '' : 'text-grey-5'" :style="l.struck ? 'text-decoration:line-through' : ''">{{ l.label }}<span v-if="l.type && l.type !== 'untyped'" class="q-ml-xs text-caption text-grey-6">{{ l.type }}</span><span v-if="l.note" class="q-ml-xs text-caption text-grey-6">· {{ l.note }}</span></span>
          <template v-if="l.override"><q-space /><q-btn data-edit flat round dense size="sm" icon="delete" color="negative" aria-label="Remove modifier" @click="dropMod"><q-tooltip>Remove modifier</q-tooltip></q-btn></template>
        </div>
        <div class="row no-wrap text-weight-bold q-mt-xs" style="border-top:1px solid rgba(142,141,139,.3)"><span class="ep-num">{{ totalText(row) }}</span><span class="q-ml-sm">Total</span></div>
        <!-- #673: a Strike's damage: dice and where they come from, the ability, each property rune (dormant or not-counted ones struck through). -->
        <template v-if="row.dmgLines">
          <div class="cc-label q-mt-sm">Damage · {{ row.dmg }}</div>
          <div v-for="(l, i) in row.dmgLines.filter((x) => !(ro && x.dormant))" :key="'d' + i" class="row no-wrap items-baseline" :class="l.struck ? 'text-grey-7' : ''">
            <span class="ep-num" :style="l.struck ? 'text-decoration:line-through' : ''">{{ l.text }}</span>
            <span class="q-ml-sm text-grey-5" :style="l.struck ? 'text-decoration:line-through' : ''">{{ l.label }}</span>
            <span v-if="l.note" class="q-ml-xs text-caption text-grey-6">· {{ l.note }}</span>
            <template v-if="l.override"><q-space /><q-btn data-edit flat round dense size="sm" icon="delete" color="negative" aria-label="Remove damage modifier" @click="setModifier(row.dmgKey, 0, damage.label)"><q-tooltip>Remove modifier</q-tooltip></q-btn></template>
          </div>
        </template>
        <template v-if="row.situational?.length">
          <div class="cc-label q-mt-sm">Situational, not included</div>
          <div v-for="(sl, i) in row.situational" :key="'s' + i" class="text-caption text-grey-4">{{ sl.label }}</div>
        </template>
      </q-card-section>
      <q-separator />
      <q-card-actions align="right"><template v-if="row.who === 'self' || row.editable"><q-btn data-edit flat no-caps icon="edit" :label="damage ? 'Edit attack modifier' : 'Edit modifier'" @click="edit(state.inspect)" /><q-btn v-if="damage" data-edit flat no-caps icon="edit" label="Edit damage modifier" @click="edit(row.dmgKey)" /></template></q-card-actions>
    </q-card>
  </q-dialog>
</template>
