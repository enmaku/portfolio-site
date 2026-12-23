<script setup>
// PROTOTYPE (#664). Trained skills and skill increases, as the rank ladder: ranks you have are filled, the step this
// choice would add is dashed (filled and ringed once chosen). Every skill is listed; only a trainable one takes a click.
import { computed, ref } from 'vue'
import { state } from '../editor-prototype/store.js'
import { skillOptions } from './build.js'
import RankDot from './RankDot.vue'
// #669 takes A and B: a Lore can be added in any trained-skill step (it counts as one of the picks).
import { cx, COMMON_LORES } from '../choices-prototype/choices.js'
const loreOk = computed(() => cx.variant !== 'C' && sl.value?.kind === 'skills' && sl.value.cat !== 'background')
const lore = ref(null); const loreOpts = ref(COMMON_LORES)
function loreFilter(val, update) { update(() => { const n = val.toLowerCase(); loreOpts.value = COMMON_LORES.filter((x) => x.toLowerCase().includes(n)) }) }
function loreNew(val, done) { const v = val.trim(); if (v) done(/ lore$/i.test(v) ? v : `${v} Lore`, 'add-unique') }
function addLore(v) { lore.value = null; if (!v || chosen.value.includes(v)) return; const now = chosen.value; if (info.value.count !== 1 && now.length >= info.value.count) return; emit('update:modelValue', info.value.count === 1 ? [v] : [...now, v]) }
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: [Array, String], default: null } })
const emit = defineEmits(['update:modelValue', 'done'])
const sl = computed(() => state.slots.find((s) => s.id === props.slotId))
const single = computed(() => sl.value.kind === 'skill')
const info = computed(() => skillOptions(sl.value))
const chosen = computed(() => (single.value ? (props.modelValue ? [props.modelValue] : []) : props.modelValue || []))
const q = ref('')
const STEPS = [0, 2, 4, 6, 8]
// The one step this choice adds: none if it is ineligible, or if a doubled training only buys another pick elsewhere.
const step = (o) => (o.why ? null : single.value ? o.rank + 2 : o.rank ? null : 2)
const cell = (o, r) => (r === step(o) ? (chosen.value.includes(o.name) ? 'new' : 'can') : r <= o.rank ? 'held' : 'off')
const rows = computed(() => info.value.options.filter((o) => o.name.toLowerCase().includes((q.value || '').toLowerCase())))
function toggle(name) {
  if (!chosen.value.includes(name) && info.value.options.find((o) => o.name === name)?.why) return
  if (single.value) return emit('update:modelValue', name)
  const now = chosen.value.filter((x) => info.value.options.some((o) => o.name === x && !o.why))
  const next = chosen.value.includes(name) ? now.filter((x) => x !== name) : info.value.count === 1 ? [name] : now.length < info.value.count ? [...now, name] : null
  if (next) emit('update:modelValue', next)
}
const good = computed(() => chosen.value.filter((x) => info.value.options.some((o) => o.name === x && !o.why)).length)
</script>
<template>
  <div v-if="sl" class="column no-wrap" style="height:100%">
    <div class="q-px-md q-pt-sm">
      <div v-for="n in info.notes" :key="n" class="text-caption text-grey-5">{{ n }}</div>
      <div v-if="!single" class="text-subtitle2" :class="good < info.count ? 'text-warning' : 'text-positive'">{{ good }} of {{ info.count }} chosen</div>
      <q-input v-model="q" dense outlined clearable placeholder="Search" class="q-mt-sm"><template #prepend><q-icon name="search" /></template></q-input>
    </div>
    <q-scroll-area class="col q-mt-xs"><q-list dense>
      <q-item v-for="o in rows" :key="o.name" :clickable="!o.why || chosen.includes(o.name)" v-ripple="!o.why || chosen.includes(o.name)" :class="{ 'ep-rankrow--on': chosen.includes(o.name) }" @click="toggle(o.name)" @dblclick="single && emit('done')">
        <q-item-section>
          <div class="ep-ladder">
            <span :class="o.why && !chosen.includes(o.name) ? 'text-grey-6' : ''">{{ o.name }}</span>
            <RankDot v-for="r in STEPS" :key="r" :rank="r" :state="cell(o, r)" />
          </div>
          <q-item-label v-if="o.note && !o.why" caption class="text-grey-5">{{ o.note }}</q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
      <div v-if="loreOk" class="q-px-md q-pt-sm q-pb-md">
        <q-select :model-value="lore" dense outlined use-input hide-selected fill-input input-debounce="0" new-value-mode="add-unique" :options="loreOpts" label="Add a Lore (counts as one pick)" :disable="good >= info.count" @filter="loreFilter" @new-value="loreNew" @update:model-value="addLore"><template #prepend><q-icon name="add" /></template></q-select>
      </div></q-scroll-area>
  </div>
</template>
