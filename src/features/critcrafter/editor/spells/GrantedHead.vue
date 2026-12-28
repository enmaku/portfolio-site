<script setup>
// The head of a group of focus or innate spells: what casts them, with the DC and attack (click for Breakdown).
import { engine, fmt, inspect } from '../store/index.js'
import ChipBtn from '../a11y/ChipBtn.vue'
import CondNum from '../conditions/CondNum.vue'
defineProps({ g: { type: Object, required: true }, edit: Boolean })
</script>
<template>
  <div class="row items-center no-wrap q-gutter-x-sm q-px-md cc-granted-head">
    <div class="col text-caption text-grey-5"><span class="text-weight-medium">{{ g.name }}</span><span v-if="g.abil" style="text-transform:capitalize"> · {{ g.tradition || 'tradition not chosen' }} · {{ g.abil }}</span></div>
    <template v-if="g.dc && !edit"><ChipBtn dense outline :aria-label="`${g.name} ${g.tradition || ''} spell DC ${engine.byKey[g.dc]?.value}`" @click="inspect(g.dc)">DC <CondNum :row="engine.byKey[g.dc]">{{ engine.byKey[g.dc]?.value }}</CondNum></ChipBtn><ChipBtn dense outline :aria-label="`${g.name}${g.tradition ? ' ' + g.tradition : ''} spell attack: ${fmt(engine.byKey[g.atk]?.value)} atk`" @click="inspect(g.atk)"><CondNum :row="engine.byKey[g.atk]">{{ fmt(engine.byKey[g.atk]?.value) }}</CondNum> atk</ChipBtn></template>
  </div>
</template>

<style scoped>
/* The height the chips give the row, so that toggling Edit does not reflow. */
.cc-granted-head { min-height: 34px; }
</style>
