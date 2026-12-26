<script setup>
// #663: pets live in the reference area's Pets tab, one card each: numbers, conditions,
// then the pet's choices as rows (each opens the choice dialog) and its abilities. The planner lists the same choices at
// their levels. The character's sheet never leaves the screen.
import { computed } from 'vue'
import { engine } from '../store/index.js'
import CondStrip from '../conditions/CondStrip.vue'
import PetStatRow from './PetStatRow.vue'
import PetNumbers from './PetNumbers.vue'
import PetBuildList from './PetBuildList.vue'
import { choicesFor, petIds, iconOf, iconTint } from './pets.js'
const pets = computed(() => petIds().map((id) => engine.value.pets.find((p) => p.id === id)).filter(Boolean))
const todo = (id) => choicesFor(id).filter((r) => r.status === 'todo').length
</script>
<template>
  <div class="column q-gutter-sm">
    <div v-if="!pets.length" class="cc-card text-grey-5">No pets. A pet arrives with the feat or class feature that grants it (Animal Companion, Familiar, an eidolon); its choices then appear here and in the plan.</div>
    <div v-for="p in pets" :key="p.id" class="cc-card">
      <div class="row items-center no-wrap q-mb-xs">
        <q-icon :name="iconOf(p.id)" size="22px" class="q-mr-sm" :class="iconTint(p.id) || 'text-grey-5'" />
        <div class="col"><div class="text-subtitle1 text-weight-bold">{{ p.name }}</div><div class="text-caption text-grey-5">{{ p.kind }}<template v-if="p.sub"> · {{ p.sub }}</template></div></div>
        <q-chip v-if="p.unsupported" dense outline color="info" icon="extension" :label="'Unsupported: ' + p.unsupported" />
      </div>
      <PetStatRow :p="p" />
      <PetNumbers v-if="p.st && p.speeds" :p="p" />
      <div v-else-if="p.note" class="text-caption text-warning q-mt-xs">{{ p.note }}</div>
      <div v-else-if="p.st" class="text-caption text-grey-5 q-mt-xs">Speed {{ p.speed }} · {{ p.size }} · {{ p.senses }}<template v-if="p.dmg"> · {{ p.attack }} {{ p.dmg }}</template><template v-if="p.skilled"> · Skilled: {{ p.skilled }}</template></div>
      <CondStrip v-if="p.st" :who="p.id" add empty="No conditions" class="q-mt-xs" />
      <q-expansion-item dense :default-opened="todo(p.id) > 0" header-class="q-px-none" :caption="todo(p.id) ? todo(p.id) + ' to choose' : ''" label="Choices" class="q-mt-xs">
        <PetBuildList :pet="p.id" />
      </q-expansion-item>
      <q-expansion-item v-if="p.abilities?.length" dense header-class="q-px-none" label="Abilities">
        <div v-for="[n, t] in p.abilities" :key="n" class="q-mb-xs"><b>{{ n }}</b> <span class="text-grey-5">{{ t }}</span></div>
      </q-expansion-item>
      <div v-if="p.credit" class="text-caption text-grey-6 q-mt-xs">Source: {{ p.credit }}</div>
    </div>
  </div>
</template>
