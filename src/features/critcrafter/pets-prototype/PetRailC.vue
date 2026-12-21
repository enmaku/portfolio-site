<script setup>
// PROTOTYPE (#663), layout C "Pet column": a column of its own between the sheet and the reference area. Every pet's
// numbers stay in view beside the character's (pets act on the same turn); the pencil opens the pet builder, a large
// dialog where all of a pet's choices are edited in place, grouped by level, with its numbers updating above them.
import { computed } from 'vue'
import { state, engine, fmt, inspect } from '../editor-prototype/store.js'
import CondNum from '../conditions-prototype/CondNum.vue'
import CondStrip from '../conditions-prototype/CondStrip.vue'
import { hpOf } from '../conditions-prototype/condActions.js'
import { choicesFor, petIds, ICON, iconTint } from './pets.js'
const pets = computed(() => petIds().map((id) => engine.value.pets.find((p) => p.id === id)).filter(Boolean))
const todo = (id) => choicesFor(id).filter((r) => r.status === 'todo').length
function openHp(p) { state.hpWho = p.sharedHp ? 'self' : p.id; state.hpDialog = true }
const SMALL = [['fort', 'Fort'], ['ref', 'Ref'], ['will', 'Will'], ['perc', 'Perc'], ['atk', null]]
</script>
<template>
  <div class="column q-gutter-sm">
    <div class="cc-label text-center">Pets</div>
    <div v-if="!pets.length" class="cc-card text-caption text-grey-5">No pets.</div>
    <div v-for="p in pets" :key="p.id" class="cc-card q-pa-sm">
      <div class="row items-center no-wrap">
        <q-icon :name="ICON[p.id]" size="18px" class="q-mr-xs" :class="iconTint(p.id) || 'text-grey-5'" />
        <div class="col" style="min-width:0"><div class="text-weight-bold ellipsis">{{ p.name }}</div><div class="text-caption text-grey-5 ellipsis">{{ p.sub }}</div></div>
        <q-btn flat round dense icon="edit" @click="state.petBuilder = p.id"><q-badge v-if="todo(p.id)" color="warning" text-color="black" floating>{{ todo(p.id) }}</q-badge><q-tooltip>Edit {{ p.name }}</q-tooltip></q-btn>
      </div>
      <template v-if="p.st">
        <div class="row no-wrap items-center q-mt-xs">
          <div class="text-center bg-primary text-white cursor-pointer q-px-sm q-py-xs" style="border-radius:8px;min-width:48px" @click="inspect(p.st.ac.key)"><div style="font-size:10px">AC</div><div class="text-subtitle1 text-weight-bold" style="line-height:1"><CondNum :row="p.st.ac">{{ p.st.ac.value }}</CondNum></div></div>
          <div class="col q-ml-sm cursor-pointer" @click="openHp(p)">
            <div class="text-caption text-grey-6" style="line-height:1">{{ p.sharedHp ? 'HP · shared with Ysolde' : 'HP' }}</div>
            <div class="text-subtitle2"><span :class="{ 'text-red-3': hpOf(p.sharedHp ? 'self' : p.id).cur === 0 }">{{ hpOf(p.sharedHp ? 'self' : p.id).cur }}</span><span class="text-grey-5"> / <CondNum :row="p.hp">{{ p.hp.value }}</CondNum></span></div>
            <q-linear-progress :value="hpOf(p.sharedHp ? 'self' : p.id).cur / hpOf(p.sharedHp ? 'self' : p.id).max" size="6px" rounded color="blue-8" track-color="blue-grey-10" />
          </div>
        </div>
        <div class="row no-wrap q-mt-xs">
          <div v-for="[k, l] in SMALL" :key="k" class="col text-center cursor-pointer" style="min-width:0" @click="inspect(p.st[k].key)"><div class="text-caption text-grey-6 ellipsis" style="font-size:10px">{{ l || p.attack }}</div><div class="text-weight-bold"><CondNum :row="p.st[k]">{{ fmt(p.st[k].value) }}</CondNum></div></div>
        </div>
        <div class="text-caption text-grey-5 ellipsis">{{ p.speed }}<template v-if="p.dmg"> · {{ p.dmg }}</template></div>
        <CondStrip :who="p.id" add class="q-mt-xs" />
      </template>
      <div v-else class="text-caption text-grey-5 q-mt-xs"><q-icon name="extension" color="info" /> Unsupported: no numbers.</div>
    </div>
  </div>
</template>
