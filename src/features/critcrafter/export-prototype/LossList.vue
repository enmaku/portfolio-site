<script setup>
// PROTOTYPE (#699). What this character has that Pathbuilder's format can't hold, in two groups. Shared by the takes.
import { computed } from 'vue'
import NoPbPill from '../editor-prototype/NoPbPill.vue'
import { losses } from './exp.js'
const props = defineProps({ c: { type: Object, required: true } })
const rows = computed(() => losses(props.c))
const of = (k) => rows.value.filter((r) => r.kind === k)
</script>
<template>
  <div v-if="!rows.length" class="row items-center no-wrap text-grey-5"><q-icon name="check" color="positive" size="18px" class="q-mr-sm" />Everything on this character fits in Pathbuilder's format.</div>
  <template v-else>
    <template v-for="[k, l] in [['out', 'Left out'], ['alt', 'Simplified']]" :key="k">
      <div v-if="of(k).length" class="q-mb-sm">
        <div class="cc-label row items-center">{{ l }}<NoPbPill v-if="k === 'out'" tip="Pathbuilder's data format has no place for these." /></div>
        <div v-for="r in of(k)" :key="r.name" class="row no-wrap q-py-xs"><div class="col-5 q-pr-sm">{{ r.name }}</div><div class="col text-grey-5">{{ r.note }}</div></div>
      </div>
    </template>
  </template>
</template>
