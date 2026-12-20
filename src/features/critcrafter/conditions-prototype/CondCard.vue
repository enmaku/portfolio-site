<script setup>
// PROTOTYPE (#666), variant B "Sheet card": a Conditions card in the sheet column (and in each pet card). Add from an
// inline search box (type, pick, done; a trailing number sets the value), change values in place, expand for rules text.
import { ref, computed, watch, nextTick } from 'vue'
import { CONDITIONS, BY_ID, SUMMARY } from './conditions.js'
import { state } from '../editor-prototype/store.js'
import { setCond, stepCond, removeCond } from './condActions.js'
import { shown, condBg, hover } from './condUi.js'
import CondDetail from './CondDetail.vue'
const props = defineProps({ who: { type: String, default: 'self' }, compact: Boolean })
const list = computed(() => shown(props.who))
const open = ref({})
const sel = ref(null)
const opts = ref(CONDITIONS)
let lastN = null
function filter(val, update) {
  const m = val.trim().match(/^(.*?)\s*(\d+)?$/); const t = (m?.[1] || '').toLowerCase(); lastN = m?.[2] ? Number(m[2]) : null
  update(() => { opts.value = CONDITIONS.filter((c) => !t || c.name.toLowerCase().includes(t)).sort((a, b) => a.name.localeCompare(b.name)) })
}
function chosen(c) {
  if (!c) return
  sel.value = null
  if (c.detail) { state.condPicker = { who: props.who, id: c.id }; return }
  const cur = state.conds[props.who].find((x) => x.id === c.id)
  setCond(props.who, c.id, lastN || (cur?.value ? cur.value + 1 : 1))
}
const box = ref(null)
watch(() => state.condFocus, () => { if (props.who === 'self') nextTick(() => box.value?.focus()) })
</script>
<template>
  <div>
    <div class="row items-center no-wrap q-mb-xs">
      <div class="cc-label col q-mb-none">{{ compact ? 'Conditions' : 'Conditions' }}</div>
      <q-select ref="box" v-model="sel" dense outlined use-input hide-selected fill-input input-debounce="0" :options="opts" option-label="name" :style="compact ? 'width:180px' : 'width:240px'" placeholder="+ Add condition" @filter="filter" @update:model-value="chosen">
        <template #option="{ itemProps, opt }"><q-item v-bind="itemProps"><q-item-section><q-item-label>{{ opt.name }}</q-item-label><q-item-label caption>{{ SUMMARY[opt.id] || 'Rules text only' }}</q-item-label></q-item-section></q-item></template>
      </q-select>
    </div>
    <div v-if="!list.length" class="text-caption text-grey-6">None. Type to add (“fri 2”, Enter).</div>
    <q-list dense separator>
      <template v-for="s in list" :key="s.c.id + (s.c.detail || '')">
        <q-item class="q-px-xs" @mouseenter="hover(s.c.id)" @mouseleave="hover(null)">
          <q-item-section avatar style="min-width:0"><q-icon name="circle" size="10px" :style="{ color: condBg(s) }" /></q-item-section>
          <q-item-section class="cursor-pointer" @click="open[s.label] = !open[s.label]">
            <q-item-label><b>{{ s.label }}</b> <q-icon :name="open[s.label] ? 'expand_less' : 'expand_more'" /></q-item-label>
            <q-item-label v-if="s.implied.length || s.suppressedBy" caption>{{ s.suppressedBy ? 'No effect while ' + s.suppressedBy.toLowerCase() : 'Includes ' + s.implied.join(', ') }}</q-item-label>
          </q-item-section>
          <q-item-section side class="row no-wrap items-center" style="flex-direction:row">
            <q-btn-group v-if="BY_ID[s.c.id].valued" unelevated><q-btn class="cc-step" dense size="sm" icon="remove" @click="stepCond(who, s.c, -1)" /><q-btn class="cc-step" dense size="sm" icon="add" :disable="s.c.value >= BY_ID[s.c.id].max" @click="stepCond(who, s.c, 1)" /></q-btn-group>
            <q-btn flat round dense icon="delete" color="negative" class="q-ml-xs" @click="removeCond(who, s.c)" />
          </q-item-section>
        </q-item>
        <q-item v-if="open[s.label]"><q-item-section><CondDetail :who="who" :c="s.c" /></q-item-section></q-item>
      </template>
    </q-list>
  </div>
</template>
