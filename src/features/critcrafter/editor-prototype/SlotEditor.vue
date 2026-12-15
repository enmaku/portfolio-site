<script setup>
import { ABILS, SKILLS, optionsFor, slotStatus, explain, setPick, toggleBoost, clearSlot, ackSlot } from './store.js'
defineProps({ sl: { type: Object, required: true } })
</script>
<template>
  <div>
    <div v-if="sl.unsupported" class="panel" style="margin-bottom:8px">
      <b>{{ sl.unsupported }}</b> <span class="chip">Unsupported entry</span>
      <div class="dim">Outside the editor's content boundary. Kept as imported, its numbers pinned, written back unchanged on export. Pick a supported feat to replace it.</div>
    </div>
    <template v-if="sl.kind === 'boost'">
      <div class="dim" style="margin-bottom:6px">Choose {{ sl.count }}{{ sl.distinct ? ', all different' : '' }}. A boost is +2 below 18 and +1 at 18 or higher.</div>
      <div class="row" style="flex-wrap:wrap;gap:6px">
        <button v-for="a in ABILS" :key="a" :class="{ on: sl.value.includes(a) }" @click="toggleBoost(sl, a)"
          :disabled="!sl.value.includes(a) && sl.value.length >= sl.count">{{ a }}<template v-if="!sl.distinct && sl.value.includes(a)"> x{{ sl.value.filter(v => v === a).length }}</template></button>
        <button v-if="!sl.distinct" @click="sl.value.length < sl.count && toggleBoost(sl, 'Int')">+ Int</button>
        <span class="chip">{{ sl.value.length }} / {{ sl.count }}</span>
      </div>
    </template>
    <template v-else-if="sl.kind === 'skill'">
      <div class="dim" style="margin-bottom:6px">Raise one skill by a rank (untrained becomes trained).</div>
      <button v-for="s in SKILLS" :key="s" class="opt" :class="{ sel: sl.value === s }" @click="setPick(sl, s)">{{ s }}</button>
    </template>
    <template v-else>
      <button v-for="o in optionsFor(sl)" :key="o.name" class="opt" :class="{ sel: sl.value === o.name }" @click="setPick(sl, o.name)">
        <b>{{ o.name }}</b>
        <span v-if="o.status === 'unmet'" class="chip warn">prerequisite not met</span>
        <span v-else-if="o.status === 'unchecked'" class="chip">prerequisite not checked</span>
        <span v-else-if="o.status === 'met'" class="chip ok">prerequisite met</span>
        <div class="dim">{{ o.fx }}<template v-if="o.pre"> · Requires: {{ o.pre.text }}</template></div>
      </button>
    </template>
    <div v-if="['unmet', 'unchecked'].includes(slotStatus(sl))" class="panel" style="margin-top:8px;border-color:var(--warn)">
      <div class="warnt">{{ explain(sl) }}</div>
      <button style="margin-top:6px" @click="ackSlot(sl)">Acknowledge and keep</button>
    </div>
    <button v-if="sl.value && (sl.kind !== 'boost' || sl.value.length)" style="margin-top:8px" @click="clearSlot(sl)">Clear</button>
  </div>
</template>
