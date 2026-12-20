<script setup>
// PROTOTYPE (#662) S1 "Caster accordion": the viewer's structure (caster > rank > spells) with an Edit switch that turns every list into an editable one.
import CritcrafterUsageBoxes from '../components/CritcrafterUsageBoxes.vue'
import CasterHead from './CasterHead.vue'
import { sp, slotCount, usedAt, casterRanks, castSlot, cycleFocus, cycleInnate, focusUsed, removeSpell, toggleSignature, rl } from './spells.js'
defineProps({ edit: Boolean })
const open = (key, list, rank, idx) => (sp.pickFor = { key, list, rank, idx })
</script>
<template>
  <div class="column q-gutter-y-sm">
    <q-expansion-item v-for="c in sp.casters" :key="c.key" default-opened dark expand-separator class="cc-card" header-class="text-subtitle1">
      <template #header><q-item-section><CasterHead :c="c" /></q-item-section></template>
      <div v-if="c.type === 'unsupported'" class="q-pa-sm"><q-banner dense rounded class="bg-grey-9">Unsupported caster, kept as imported. Spells show read-only; slots follow the import ({{ c.slots[1] }} at rank 1) and can take a custom modifier.</q-banner>
        <div class="cc-label q-mt-sm">Spells (imported)</div><div>{{ c.readonly.join(', ') }}</div>
        <div class="row items-center q-mt-sm"><span class="col">Rank 1</span><CritcrafterUsageBoxes :used="sp.used['unk:1'] || 0" :max="slotCount(c, 1)" label="slots" @cycle="castSlot(c, 1)" /></div></div>
      <template v-else>
        <div class="cc-label q-px-sm q-pt-sm row items-center"><span class="col">Cantrips · {{ c.cantrips.length }}/{{ c.cantripSlots }}</span><q-btn v-if="edit" dense flat round icon="add" @click="open(c.key, 'cantrips', 0)" /></div>
        <q-list dense><q-item v-for="(n, i) in c.cantrips" :key="n + i"><q-item-section>{{ n }}</q-item-section><q-item-section side class="text-grey-6">at will</q-item-section>
          <q-item-section v-if="edit" side><q-btn dense flat round icon="swap_horiz" @click="open(c.key, 'cantrips', 0, i)" /></q-item-section><q-item-section v-if="edit" side><q-btn dense flat round icon="close" @click="removeSpell(c, 'cantrips', 0, i)" /></q-item-section></q-item></q-list>
        <template v-for="r in casterRanks(c)" :key="r">
          <div class="row items-center q-px-sm q-mt-sm"><div class="cc-label col">{{ rl(r) }} · {{ c.type === 'prepared' ? slotCount(c, r) + ' slots' : (c.rep[r] || []).length + '/' + c.repSize[r] + ' known' }}</div>
            <CritcrafterUsageBoxes v-if="c.type === 'spontaneous'" :used="usedAt(c, r)" :max="slotCount(c, r)" label="slots" @cycle="castSlot(c, r)" /></div>
          <q-list v-if="c.type === 'prepared'" dense><q-item v-for="i in slotCount(c, r)" :key="i" :clickable="edit" @click="edit && open(c.key, 'prep', r, i - 1)">
            <q-item-section><span :class="c.prep[r]?.[i - 1] ? '' : 'text-warning'">{{ c.prep[r]?.[i - 1] || '— empty slot —' }}</span></q-item-section>
            <q-item-section v-if="!edit && c.prep[r]?.[i - 1]" side><q-btn dense flat round :icon="sp.used[`${c.key}:${r}:${i - 1}`] ? 'check_box' : 'check_box_outline_blank'" @click="castSlot(c, r, i - 1)"><q-tooltip>Mark cast</q-tooltip></q-btn></q-item-section>
            <q-item-section v-if="edit && c.prep[r]?.[i - 1]" side><q-btn dense flat round icon="close" @click.stop="removeSpell(c, 'prep', r, i - 1)" /></q-item-section></q-item></q-list>
          <q-list v-else dense><q-item v-for="(n, i) in c.rep[r] || []" :key="n"><q-item-section>{{ n }}</q-item-section>
            <q-item-section side><q-chip v-if="c.sig?.[r] === n" dense color="primary" text-color="white" icon="star">Signature<q-tooltip>Castable heightened at any rank</q-tooltip></q-chip></q-item-section>
            <q-item-section v-if="edit" side><q-btn dense flat round :icon="c.sig?.[r] === n ? 'star' : 'star_border'" @click="toggleSignature(c, r, n)"><q-tooltip>Signature spell</q-tooltip></q-btn></q-item-section>
            <q-item-section v-if="edit" side><q-btn dense flat round icon="close" @click="removeSpell(c, 'rep', r, i)" /></q-item-section></q-item>
            <q-item v-if="edit" clickable @click="open(c.key, 'rep', r)"><q-item-section class="text-primary">+ Add to rank {{ r }} repertoire</q-item-section></q-item></q-list>
        </template>
        <div v-if="c.type === 'prepared'" class="q-px-sm q-mt-sm"><div class="cc-label row items-center"><span class="col">Spellbook · {{ c.book.length }} spells</span><q-btn v-if="edit" dense flat round icon="add" @click="open(c.key, 'book', null)" /></div>
          <div class="text-caption text-grey-5">{{ c.book.join(', ') }}</div></div>
      </template>
    </q-expansion-item>
    <div class="cc-card"><div class="cc-label row items-center"><span class="col">Focus · pool {{ sp.focus.pool }}</span><CritcrafterUsageBoxes :used="focusUsed()" :max="sp.focus.pool" label="focus points" @cycle="cycleFocus()" /></div>
      <q-list dense><q-item v-for="s in sp.focus.sources" :key="s.spell"><q-item-section>{{ s.spell }}<q-item-label caption>{{ s.from }}</q-item-label></q-item-section><q-item-section side><q-chip dense outline>granted</q-chip></q-item-section></q-item></q-list></div>
    <div class="cc-card"><div class="cc-label">Innate</div>
      <q-list dense><q-item v-for="s in sp.innate" :key="s.spell"><q-item-section>{{ s.spell }}<q-item-label caption>{{ s.from }} · {{ s.tradition }}, {{ s.abil }}</q-item-label></q-item-section>
        <q-item-section side><CritcrafterUsageBoxes v-if="s.perDay" :used="sp.used['inn:' + s.spell] || 0" :max="s.perDay" label="per day" @cycle="cycleInnate(s)" /><span v-else class="text-grey-6">at will</span></q-item-section></q-item></q-list></div>
  </div>
</template>
