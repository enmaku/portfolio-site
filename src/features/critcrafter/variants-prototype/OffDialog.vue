<script setup>
// PROTOTYPE (#675) take C: turning Free Archetype or Ancestry Paragon off with picks in its slots asks what to do with each
// pick first. Default: move to the nearest empty slot of the same kind if there is one, else keep it, flagged.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { vs, RULES, moveTargets, targetLabel, applyOffDialog } from './variants.js'
const d = computed(() => vs.offDialog)
const slot = (id) => state.slots.find((s) => s.id === id)
// Each empty target can take only one pick: a target already chosen by another row is left out of this row's options.
function options(row) {
  const s = slot(row.id)
  const used = new Set(d.value.rows.filter((r) => r !== row && r.action.startsWith('move:')).map((r) => r.action.slice(5)))
  return [
    ...moveTargets(s).filter((t) => !used.has(t.id)).slice(0, 4).map((t) => ({ label: `Move to ${targetLabel(t)}`, value: 'move:' + t.id })),
    { label: 'Keep it, flagged (still counts)', value: 'keep' },
    { label: 'Remove it', value: 'remove' },
  ]
}
</script>
<template>
  <q-dialog :model-value="!!d" persistent @update:model-value="(v) => { if (!v) vs.offDialog = null }">
    <q-card v-if="d" dark style="width:560px;max-width:92vw">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <q-icon :name="RULES[d.key].icon" size="22px" class="q-mr-sm" :style="{ color: RULES[d.key].color }" />
        <div class="text-h6 col">Turn {{ RULES[d.key].name }} off</div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="vs.offDialog = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pt-none text-grey-4">Its empty slots go away. These {{ d.rows.length }} slots hold picks: choose what happens to each.</q-card-section>
      <q-list dark separator>
        <q-item v-for="row in d.rows" :key="row.id">
          <q-item-section>
            <q-item-label>{{ slot(row.id).value }}</q-item-label>
            <q-item-label caption class="text-grey-5">{{ slot(row.id).label }} · level {{ slot(row.id).level }}{{ slot(row.id).level > state.level ? ' (planned)' : '' }}</q-item-label>
          </q-item-section>
          <q-item-section side style="min-width:260px">
            <q-select v-model="row.action" dense dark outlined emit-value map-options :options="options(row)" />
          </q-item-section>
        </q-item>
      </q-list>
      <q-card-actions align="right">
        <q-btn flat no-caps label="Cancel" @click="vs.offDialog = null" />
        <q-btn unelevated no-caps color="teal" :label="`Turn ${RULES[d.key].name} off`" @click="applyOffDialog()" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
