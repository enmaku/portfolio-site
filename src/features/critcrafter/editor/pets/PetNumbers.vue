<script setup>
// #663: what doesn't fit the card's one row of numbers: Speeds, size and senses, every Strike with its damage or action with its DC, and the skills.
// Every number opens its Breakdown.
import CondNum from '../conditions/CondNum.vue'
import { fmt, inspect } from '../store/index.js'
defineProps({ p: { type: Object, required: true } })
const RANKS = ['U', '', 'T', '', 'E', '', 'M', '', 'L']
</script>
<template>
  <div class="text-caption text-grey-5 q-mt-xs">
    <div class="row items-center q-gutter-x-sm">
      <button v-for="s in p.speeds" :key="s.type" type="button" class="ep-plain" @click="inspect(s.row.key)">{{ s.type === 'land' ? 'Speed' : s.type }} <CondNum :row="s.row">{{ s.row.value }}</CondNum> ft</button>
      <span>{{ [p.size, p.senses].filter(Boolean).join(' · ') }}</span>
    </div>
    <div v-for="a in p.attacks" :key="a.name">
      <button type="button" class="ep-plain" @click="inspect(a.atk.key)">{{ a.name }} <CondNum :row="a.atk">{{ a.dc ? `DC ${a.atk.value}` : fmt(a.atk.value) }}</CondNum> · {{ a.text }}<template v-if="a.traits.length"> ({{ a.traits.join(', ') }})</template></button>
    </div>
    <q-expansion-item v-if="p.skills.length" dense header-class="q-px-none" label="Skills">
      <div class="row q-gutter-x-md">
        <button v-for="s in p.skills" :key="s.row.key" type="button" class="ep-plain" @click="inspect(s.row.key)">{{ s.name }} <CondNum :row="s.row">{{ fmt(s.row.value) }}</CondNum> <span class="text-grey-6">{{ RANKS[s.rank] }}</span></button>
      </div>
    </q-expansion-item>
  </div>
</template>
