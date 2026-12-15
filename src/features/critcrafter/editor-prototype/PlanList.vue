<script setup>
// The planner: every level's choices as compact buttons. Future levels are dimmed (planned, not yet applied).
import { state, slotStatus, slotText } from './store.js'
defineProps({ onlyOpen: Boolean, levelOnly: { type: Number, default: 0 } })
const levels = () => [...new Set(state.slots.map((s) => s.level))]
</script>
<template>
  <div>
    <template v-for="lv in levels().filter((l) => !levelOnly || l === levelOnly)" :key="lv">
      <div class="lvlh">Level {{ lv }}<span v-if="lv > state.level" class="dim"> · planned</span></div>
      <button v-for="s in state.slots.filter((x) => x.level === lv && (!onlyOpen || slotStatus(x) !== 'ok'))" :key="s.id" class="slotbtn"
        :class="[slotStatus(s), { future: lv > state.level }]" @click="state.picking = s.id">
        <span class="t">{{ s.label }}<template v-if="s.imported"> · imported</template><template v-if="['unmet','unchecked'].includes(slotStatus(s))"> · ⚠ prerequisite</template><template v-if="slotStatus(s) === 'unsupported'"> · unsupported</template></span>
        {{ slotText(s) || 'Not selected' }}
      </button>
    </template>
  </div>
</template>
