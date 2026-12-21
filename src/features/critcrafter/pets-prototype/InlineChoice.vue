<script setup>
// PROTOTYPE (#663), layout C. One pet choice edited in place (no second dialog): a name field, option chips (with the
// chosen option's text under them) or a dropdown for long lists, a checklist with a count, or the boost buttons.
// Every change applies at once and is one undo entry.
import { computed, ref, watch } from 'vue'
import { state } from '../editor-prototype/store.js'
import { setChoice, ABILS } from './pets.js'
const props = defineProps({ r: { type: Object, required: true } })
const p = computed(() => state.pets[props.r.pet])
const name = ref(p.value.name)
watch(() => p.value.name, (v) => (name.value = v))
const saveName = () => { if (name.value !== p.value.name) setChoice(props.r.pet, 'name', name.value) }
const cur = computed(() => (props.r.kind === 'multi' ? (props.r.key === 'abilities' ? p.value.abilities : p.value.resist) : props.r.kind === 'boosts' ? p.value.boosts[props.r.key.slice(7)] || [] : p.value[props.r.key]))
const chosen = computed(() => props.r.options?.find((o) => o.name === cur.value))
function toggle(n) {
  const arr = [...cur.value]
  const i = arr.indexOf(n)
  if (i >= 0) arr.splice(i, 1)
  else if (arr.length < props.r.count) arr.push(n)
  else return
  setChoice(props.r.pet, props.r.key, arr)
}
const groups = computed(() => [...new Set((props.r.options || []).map((o) => o.group || ''))])
</script>
<template>
  <div>
    <q-input v-if="r.kind === 'name'" v-model="name" dense outlined :placeholder="'Name'" style="max-width:280px" @blur="saveName" @keyup.enter="saveName" />
    <div v-else-if="r.kind === 'info'" class="text-grey-4">{{ r.value }} <div class="text-caption text-grey-6">{{ r.text }}</div></div>
    <template v-else-if="r.kind === 'single'">
      <q-select v-if="r.options.length > 8" :model-value="cur" :options="r.options.map((o) => o.name)" dense outlined clearable placeholder="Choose" style="max-width:280px" @update:model-value="(v) => setChoice(r.pet, r.key, v)" />
      <div v-else class="row q-gutter-xs">
        <q-btn v-for="o in r.options" :key="o.name" dense no-caps unelevated :outline="cur !== o.name" :color="cur === o.name ? 'primary' : 'grey-6'" :label="o.name" @click="setChoice(r.pet, r.key, cur === o.name ? null : o.name)"><q-tooltip max-width="320px">{{ o.fx }}</q-tooltip></q-btn>
      </div>
      <div v-if="chosen" class="text-caption text-grey-5 q-mt-xs">{{ chosen.fx }}</div>
    </template>
    <div v-else-if="r.kind === 'multi'">
      <div class="text-caption q-mb-xs" :class="cur.length < r.count ? 'text-warning' : 'text-positive'">{{ cur.length }} of {{ r.count }} chosen</div>
      <div v-for="g in groups" :key="g" class="q-mb-xs">
        <div v-if="g" class="text-caption text-grey-6">{{ g === 'master' ? 'Master abilities' : 'Familiar abilities' }}</div>
        <div class="row q-gutter-xs"><q-chip v-for="o in r.options.filter((x) => (x.group || '') === g)" :key="o.name" dense clickable :outline="!cur.includes(o.name)" :color="cur.includes(o.name) ? 'primary' : 'grey-6'" :text-color="cur.includes(o.name) ? 'white' : 'grey-4'" :disable="!cur.includes(o.name) && cur.length >= r.count" :icon="cur.includes(o.name) ? 'check' : undefined" @click="toggle(o.name)">{{ o.name }}<q-tooltip max-width="320px">{{ o.fx }}</q-tooltip></q-chip></div>
      </div>
    </div>
    <div v-else-if="r.kind === 'boosts'" class="row items-center q-gutter-xs">
      <q-btn v-for="a in ABILS" :key="a" dense no-caps unelevated :outline="!cur.includes(a)" :color="cur.includes(a) ? 'primary' : 'grey-6'" :label="a" style="min-width:52px" @click="toggle(a)" />
      <span class="text-caption q-ml-sm" :class="cur.length === 4 ? 'text-positive' : 'text-warning'">{{ cur.length }} of 4</span>
    </div>
  </div>
</template>
