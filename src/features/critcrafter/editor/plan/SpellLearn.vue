<script setup>
// #669: choose the spells one level adds to a spellbook or a repertoire: cantrips, spells and curriculum spells counted apart,
// the rank cap for that level, spells known already shown (and not offered again). A repertoire learns a lower-rank spell
// heightened to the level's rank. v-model is the step's list of { id, name }.
import { computed, ref } from 'vue'
import { rl } from '../spells/spells.js'
import { view } from '../store/index.js'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])
const w = computed(() => view.value.choice(props.slotId))
const level = computed(() => view.value.slot(props.slotId).level)
const q = ref(''); const showHigh = ref(false)
const search = ref(null); const list = ref(null)
usePickerKeys({ search, list })
const chosen = computed(() => new Set(props.modelValue.map((r) => r.id)))
const groups = computed(() => {
  const needle = (q.value || '').trim().toLowerCase()
  const found = w.value.options.filter((c) => (!needle || c.name.toLowerCase().includes(needle)) && (showHigh.value || c.rank <= w.value.cap || chosen.value.has(c.id)))
  return [...new Set(found.map((c) => c.rank))].sort((a, b) => a - b).map((r) => ({ r, items: found.filter((c) => c.rank === r) }))
})
const picked = computed(() => {
  const mine = w.value.options.filter((o) => chosen.value.has(o.id))
  const ranked = mine.filter((o) => o.rank > 0)
  // Curriculum spells beyond the number asked for count with the others.
  const curriculum = Math.min(ranked.filter((o) => o.curriculum).length, w.value.curriculum)
  return { cantrips: mine.length - ranked.length, spells: ranked.length - curriculum, curriculum }
})
// Where each pick is of another rank, a rank already picked is closed.
const rankTaken = (c) => !!w.value.pick?.distinct && c.rank > 0 && w.value.options.some((o) => o.id !== c.id && o.rank === c.rank && chosen.value.has(o.id))
const full = (c) => rankTaken(c) || (c.rank === 0 ? picked.value.cantrips >= w.value.cantrips : picked.value.spells >= w.value.spells && !(c.curriculum && picked.value.curriculum < w.value.curriculum))
const taken = (c) => c.known !== null && !chosen.value.has(c.id)
function toggle(c) {
  const on = chosen.value.has(c.id)
  if (!on && (taken(c) || full(c))) return
  emit('update:modelValue', on ? props.modelValue.filter((r) => r.id !== c.id) : [...props.modelValue, { id: c.id, name: c.name }])
}
const repertoire = computed(() => w.value.type === 'spontaneous')
// A new source (a class at level 1, an archetype at its dedication) starts with cantrips.
const starting = computed(() => w.value.cantrips > 0)
const intro = computed(() => {
  if (w.value.pick) return w.value.pick.note
  if (!repertoire.value) return `${starting.value ? `A new spellbook starts with cantrips${w.value.spells ? ' and rank 1 spells' : ''}.` : `This level adds spells to your spellbook, of rank ${w.value.cap} or lower.`} Prepare them on the Spells tab.`
  if (starting.value && !w.value.spells) return 'A new repertoire starts with cantrips.'
  if (w.value.mixed) return 'This level adds spells of several ranks to your repertoire, one for each new slot. Each is known at its own rank.'
  return starting.value ? 'A new repertoire starts with cantrips and rank 1 spells, besides those your bloodline grants.' : `This level adds rank ${w.value.cap} spells to your repertoire. A lower-rank spell is learned heightened to rank ${w.value.cap}.`
})
const knownAt = (c) => (c.known === 'granted' ? 'from your bloodline' : c.known === 'taught' ? (w.value.taughtNote || 'your familiar knows it already') : c.known === 'added' ? `already in your ${repertoire.value ? 'repertoire' : 'spellbook'}` : `learned at level ${c.known}`)
const caption = (c) => [c.curriculum ? 'curriculum' : '', repertoire.value && !w.value.mixed && c.rank > 0 && c.rank < w.value.cap ? `heightened to rank ${w.value.cap}` : '',
  c.entry.system.traits.rarity !== 'common' ? c.entry.system.traits.rarity : '', (c.entry.system.traits.traditions || []).join(', ')].filter(Boolean).join(' · ')
const counts = computed(() => [['Cantrips', 'cantrips'], ['Spells', 'spells'], ['Curriculum spells', 'curriculum']].filter(([, k]) => w.value[k]))
</script>
<template>
  <div class="column no-wrap" style="height:100%">
    <div class="q-px-md q-pt-sm">
      <div class="text-grey-5">{{ intro }}</div>
      <div class="row q-gutter-md q-mt-xs text-subtitle2">
        <span v-for="[label, k] in counts" :key="k" :class="picked[k] < w[k] ? 'text-warning' : 'text-positive'">{{ label }} {{ picked[k] }} of {{ w[k] }}</span>
      </div>
      <div class="row items-center q-gutter-sm q-mt-xs no-wrap">
        <q-input ref="search" v-model="q" dense outlined clearable placeholder="Search spells" aria-label="Search spells" class="col"><template #prepend><q-icon name="search" /></template></q-input>
        <q-toggle v-if="!w.pick" v-model="showHigh" dense label="Show higher-rank" />
      </div>
    </div>
    <q-scroll-area class="col q-mt-xs"><div ref="list" v-roving role="listbox" aria-label="Spells" aria-multiselectable="true" class="q-px-md q-pb-md">
      <template v-for="g in groups" :key="g.r">
        <div class="cc-label q-mt-sm">{{ rl(g.r) }}<span v-if="g.r > w.cap" class="text-warning"> · above rank {{ w.cap }}</span></div>
        <q-list dense role="group" :aria-label="rl(g.r)">
          <q-item v-for="c in g.items" :key="c.id" dense :clickable="!taken(c)" role="option" :aria-selected="chosen.has(c.id)" :aria-disabled="taken(c) ? 'true' : undefined" @click="toggle(c)" :class="{ 'text-grey-6': taken(c) || (!chosen.has(c.id) && rankTaken(c)) }">
            <q-item-section avatar style="min-width:32px"><q-icon :name="chosen.has(c.id) || taken(c) ? 'check_box' : 'check_box_outline_blank'" :color="taken(c) ? 'grey-7' : chosen.has(c.id) ? 'primary' : 'grey-5'" /></q-item-section>
            <q-item-section><q-item-label>{{ c.name }}</q-item-label><q-item-label caption>{{ caption(c) }}</q-item-label></q-item-section>
            <q-item-section side><span v-if="taken(c)" class="text-caption">{{ knownAt(c) }}</span><span v-else-if="c.rank > w.cap" class="text-caption text-warning">too high for level {{ level }}</span></q-item-section>
          </q-item>
        </q-list>
      </template>
    </div></q-scroll-area>
  </div>
</template>
