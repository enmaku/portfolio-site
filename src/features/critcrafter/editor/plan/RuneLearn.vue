<script setup>
// The runes one step adds to the runic repertoire, or (Runic Tattoo) picks among those in it: by rune level, runes learned
// already shown and not offered again. v-model is the step's list of { id, name }.
import { computed, ref } from 'vue'
import { view } from '../store/index.js'
import ReadButton from '../shell/ReadButton.vue'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
const props = defineProps({ slotId: { type: String, required: true }, modelValue: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])
const w = computed(() => view.value.choice(props.slotId))
const q = ref(''); const showHigh = ref(false)
const search = ref(null); const list = ref(null)
usePickerKeys({ search, list })
const chosen = computed(() => new Set(props.modelValue.map((r) => r.id)))
const groups = computed(() => {
  const needle = (q.value || '').trim().toLowerCase()
  const found = w.value.options.filter((c) => (!needle || c.name.toLowerCase().includes(needle)) && (showHigh.value || c.status !== 'level' || chosen.value.has(c.id)))
  return [...new Set(found.map((c) => c.level))].sort((a, b) => a - b).map((l) => ({ l, items: found.filter((c) => c.level === l) }))
})
const taken = (c) => c.status === 'taken-twice' && !chosen.value.has(c.id)
// A step for one rune swaps it; a fuller one has to have one unticked first.
function toggle(c) {
  const on = chosen.value.has(c.id)
  if (!on && (taken(c) || (props.modelValue.length >= w.value.count && w.value.count > 1))) return
  const rest = props.modelValue.filter((r) => r.id !== c.id)
  emit('update:modelValue', on ? rest : [...(w.value.count === 1 ? [] : rest), { id: c.id, name: c.name }])
}
const intro = computed(() => (w.value.known ? 'Choose one of the runes in your repertoire.' : `Runes of level ${w.value.maxLevel} or lower for your runic repertoire.`))
const caption = (c) => [c.entry.system.traits.value.filter((t) => t !== 'rune').join(', '), c.entry.system.usage].filter(Boolean).join(' · ')
</script>
<template>
  <div class="column no-wrap" style="height:100%">
    <div class="q-px-md q-pt-sm">
      <div class="text-grey-5">{{ intro }}</div>
      <div class="q-mt-xs text-subtitle2" :class="modelValue.length < w.count ? 'text-warning' : 'text-positive'">Runes {{ modelValue.length }} of {{ w.count }}</div>
      <div class="row items-center q-gutter-sm q-mt-xs no-wrap">
        <q-input ref="search" v-model="q" dense outlined clearable placeholder="Search runes" aria-label="Search runes" class="col"><template #prepend><q-icon name="search" /></template></q-input>
        <q-toggle v-if="!w.known" v-model="showHigh" dense label="Show ineligible" />
      </div>
    </div>
    <q-scroll-area class="col q-mt-xs"><div ref="list" v-roving role="listbox" aria-label="Runes" aria-multiselectable="true" class="q-px-md q-pb-md">
      <div v-if="!w.options.length" class="text-grey-5">No runes in your repertoire yet.</div>
      <template v-for="g in groups" :key="g.l">
        <div class="cc-label q-mt-sm">Level {{ g.l }}</div>
        <q-list dense role="group" :aria-label="`Level ${g.l}`">
          <q-item v-for="c in g.items" :key="c.id" dense :clickable="!taken(c)" role="option" :aria-selected="chosen.has(c.id)" :aria-disabled="taken(c) ? 'true' : undefined" @click="toggle(c)" :class="{ 'text-grey-6': taken(c) }">
            <q-item-section avatar style="min-width:32px"><q-icon :name="chosen.has(c.id) || taken(c) ? 'check_box' : 'check_box_outline_blank'" :color="taken(c) ? 'grey-7' : chosen.has(c.id) ? 'primary' : 'grey-5'" /></q-item-section>
            <q-item-section><q-item-label>{{ c.name }}</q-item-label><q-item-label caption>{{ caption(c) }}</q-item-label></q-item-section>
            <q-item-section side><span v-if="taken(c)" class="text-caption">learned at level {{ c.learned }}</span><span v-else-if="c.status === 'level'" class="text-caption text-warning">level {{ c.level }} rune</span></q-item-section>
            <q-item-section side><ReadButton :of="c.id" :name="c.name" /></q-item-section>
          </q-item>
        </q-list>
      </template>
    </div></q-scroll-area>
  </div>
</template>
