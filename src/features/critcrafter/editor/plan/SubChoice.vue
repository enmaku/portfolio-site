<script setup>
// #669: the choice inside an entry: a skill (rank ladder letters), a Lore (type or pick; custom allowed) or one of its
// own options. Ineligible ones hidden until "Show ineligible" (site standard); the current answer always listed.
import ChipBtn from '../a11y/ChipBtn.vue'
import { computed, ref } from 'vue'
import { slotById, choiceFor } from '../store/index.js'
import RankDot from './RankDot.vue'
import LoreAdd from './LoreAdd.vue'
import { loreName } from './lores.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: String, default: null } })
const emit = defineEmits(['update:modelValue'])
const info = computed(() => choiceFor(slotById(props.slotId), props.modelValue))
const opts = computed(() => info.value.options)
const showBad = ref(false)
const rows = computed(() => opts.value.filter((o) => showBad.value || !o.why || o.name === props.modelValue))
const loreNames = () => opts.value.filter((o) => !o.why || o.name === props.modelValue).map((o) => o.name) // one that can't be chosen can still be typed
const loreOpts = ref(loreNames())
function filterLore(val, update) { update(() => { const n = val.toLowerCase(); loreOpts.value = loreNames().filter((x) => x.toLowerCase().includes(n)) }) }
function addLore(val, done) { const name = loreName(val, opts.value.map((o) => o.name)); if (name) done(name, 'add-unique') }
</script>
<template>
  <div>
    <q-select v-if="info.custom === 'lore'" :model-value="modelValue" dense outlined use-input fill-input hide-selected input-debounce="0" new-value-mode="add-unique" :options="loreOpts" label="Lore" @filter="filterLore" @new-value="addLore" @update:model-value="emit('update:modelValue', $event)">
      <template #no-option><q-item><q-item-section class="text-grey-6">Type a Lore and press Enter to add it</q-item-section></q-item></template>
    </q-select>
    <template v-else>
      <div class="row items-center q-gutter-xs">
        <ChipBtn v-for="o in rows" :key="o.name" dense :aria-pressed="modelValue === o.name" :outline="modelValue !== o.name" :color="modelValue === o.name ? 'primary' : o.why ? 'grey-8' : undefined" :text-color="modelValue === o.name ? 'white' : o.why ? 'grey-5' : undefined" @click="emit('update:modelValue', o.name)">
          <RankDot v-if="o.rank !== undefined" :rank="o.rank" class="q-mr-xs" />{{ o.name }}<q-tooltip v-if="o.why || o.note">{{ o.why || o.note }}</q-tooltip></ChipBtn>
      </div>
      <LoreAdd v-if="info.lores" class="q-mt-sm" style="max-width:320px" :lores="info.lores" :options="opts" @add="emit('update:modelValue', $event)" />
      <q-toggle v-if="opts.some((o) => o.why)" v-model="showBad" dense size="sm" label="Show ineligible" class="q-mt-xs text-caption" />
    </template>
  </div>
</template>
