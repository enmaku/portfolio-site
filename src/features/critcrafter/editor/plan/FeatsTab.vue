<script setup>
// The Feats tab: feats up to the current level with their choices and warnings, then dormant ones (#675).
import { computed } from 'vue'
import { state, engine as e, todos, slotStatus, slotText, STATUS_TEXT } from '../store/index.js'
import { RULES, ruleOfSlot, isDormant, rowTint, deleteDormant } from './variants.js'
import { ro } from '../viewerLink/view.js' // #709
// The choices inside a feat, listed under it.
const inner = (s) => state.slots.filter((x) => ['sub', 'langs'].includes(x.kind) && x.grantedBy === s.id)
// A visitor isn't shown what wasn't chosen (#754).
const feats = computed(() => e.value.featList.filter((f) => !ro.value || f.name)) // the engine is a computed ref: .value, or the tab throws and shows nothing (#808)
const dormant = computed(() => state.slots.filter((s) => s.kind === 'feat' && s.value && s.level <= state.level && isDormant(s)))
import HitButton from '../a11y/HitButton.vue'
import ReadButton from '../shell/ReadButton.vue'
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-banner v-if="!ro && todos.length" dense rounded class="bg-warning text-black q-mb-sm">You have {{ todos.length }} unselected choices up to this level in your plan.</q-banner>
  <q-list v-roving role="group" aria-label="Feats" dense separator><q-item v-for="f in feats" :key="f.slot.id" clickable role="group" tabindex="-1" class="ep-hitcard" :style="rowTint(f.slot, false)" @click="state.picking = f.slot.id"><q-item-section><HitButton :aria-label="f.name ? `${f.name}, ${f.cat.replace('-', ' ')}, level ${f.level}` : undefined">{{ f.name || '— not selected —' }}</HitButton><span v-for="x in inner(f.slot).filter((y) => !ro || slotText(y))" :key="x.id" class="text-caption" :class="slotText(x) ? 'text-grey-5' : 'text-warning'">{{ slotText(x) || 'Not chosen: ' + x.label }}</span></q-item-section>
    <q-item-section v-if="STATUS_TEXT[slotStatus(f.slot)] && slotStatus(f.slot) !== 'todo'" side><q-chip dense color="warning" text-color="black" icon="warning">{{ STATUS_TEXT[slotStatus(f.slot)] }}</q-chip></q-item-section>
    <q-item-section v-if="f.slot.ref" side><ReadButton :of="f.slot.ref" :name="f.name" /></q-item-section>
    <q-item-section side><q-chip dense outline :icon="ruleOfSlot(f.slot) ? RULES[ruleOfSlot(f.slot)].icon : undefined" :style="ruleOfSlot(f.slot) ? { color: RULES[ruleOfSlot(f.slot)].color } : {}">L{{ f.level }} {{ f.cat.replace('-', ' ') }}</q-chip></q-item-section></q-item></q-list>
  <!-- #675: dormant picks are listed apart, not counted. -->
  <q-expansion-item v-if="!ro && dormant.length" dense icon="bedtime" header-class="text-grey-5" :label="`Dormant (${dormant.length}): their variant rule is off`" class="q-mt-sm">
    <q-list v-roving dense><q-item v-for="s in dormant" :key="s.id" clickable tabindex="-1" class="ep-dormant ep-hitcard" :style="rowTint(s, true)" @click="state.picking = s.id"><q-item-section style="text-decoration:line-through"><HitButton :aria-label="`${s.value}, dormant`" style="text-decoration:inherit">{{ s.value }}</HitButton></q-item-section><q-item-section side><q-chip dense outline>L{{ s.level }} {{ s.cat.replace('-', ' ') }}</q-chip></q-item-section><q-item-section side style="opacity:1"><q-btn data-edit flat round dense size="sm" icon="delete" color="negative" :aria-label="`Delete ${s.value}`" @click.stop="deleteDormant([s])"><q-tooltip>Delete {{ s.value }}</q-tooltip></q-btn></q-item-section></q-item></q-list>
  </q-expansion-item>
</template>
