<script setup>
// #669: the choice inside a feat: a skill (rank ladder letters), a Lore (type or pick; custom allowed) or a
// cantrip. Ineligible entries hidden until "Show ineligible" (site standard); the current answer always listed.
import { computed, ref } from 'vue'
import { subDef, subOptions } from './choices.js'
import { skillsAt } from './build.js'
import ChipBtn from '../a11y/ChipBtn.vue'
import RankDot from './RankDot.vue'
const props = defineProps({ featSlot: { type: Object, required: true }, modelValue: { type: String, default: null }, compact: Boolean })
const emit = defineEmits(['update:modelValue'])
const d = computed(() => subDef(props.featSlot))
const opts = computed(() => subOptions(props.featSlot, skillsAt))
const showBad = ref(false)
const rows = computed(() => opts.value.filter((o) => showBad.value || !o.why || o.name === props.modelValue))
const loreOpts = ref(opts.value.map((o) => o.name))
function filterLore(val, update) { update(() => { const n = val.toLowerCase(); loreOpts.value = opts.value.map((o) => o.name).filter((x) => x.toLowerCase().includes(n)) }) }
function addLore(val, done) { const v = val.trim(); if (!v) return; done(/ lore$/i.test(v) ? v : `${v} Lore`, 'add-unique') }
</script>
<template>
  <div v-if="d">
    <div v-if="!compact" class="text-grey-5 q-mb-xs">{{ d.text }}</div>
    <q-select v-if="d.kind === 'lore'" :model-value="modelValue" dense outlined use-input fill-input hide-selected input-debounce="0" new-value-mode="add-unique" :options="loreOpts" :label="d.label" @filter="filterLore" @new-value="addLore" @update:model-value="emit('update:modelValue', $event)">
      <template #no-option><q-item><q-item-section class="text-grey-6">Type a Lore and press Enter to add it</q-item-section></q-item></template>
    </q-select>
    <template v-else>
      <div class="row items-center q-gutter-xs">
        <ChipBtn v-for="o in rows" :key="o.name" dense :aria-pressed="modelValue === o.name" :outline="modelValue !== o.name" :color="modelValue === o.name ? 'primary' : o.why ? 'grey-8' : undefined" :text-color="modelValue === o.name ? 'white' : o.why ? 'grey-5' : undefined" @click="emit('update:modelValue', o.name)">
          <RankDot v-if="o.rank !== undefined" :rank="o.rank" class="q-mr-xs" />{{ o.name }}<q-tooltip v-if="o.why || o.note">{{ o.why || o.note }}</q-tooltip></ChipBtn>
      </div>
      <q-toggle v-if="opts.some((o) => o.why)" v-model="showBad" dense size="sm" label="Show ineligible" class="q-mt-xs text-caption" />
    </template>
  </div>
</template>
