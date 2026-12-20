<script setup>
// PROTOTYPE (#662) S3 "Play | Prepare": two modes. Play is one flat list by rank across every caster, each spell with its source and a cast button
// (heighten from a menu). Prepare is the build side: per-caster cards with slot sockets, repertoire counts, spellbook, validation up front.
import { ref } from 'vue'
import CritcrafterUsageBoxes from '../components/CritcrafterUsageBoxes.vue'
import CasterHead from './CasterHead.vue'
import { sp, slotCount, usedAt, casterRanks, castSlot, cycleFocus, cycleInnate, focusUsed, removeSpell, toggleSignature, rl, issuesOf, spellInfo } from './spells.js'
const mode = ref('play')
const open = (key, list, rank, idx) => (sp.pickFor = { key, list, rank, idx })
// Play view rows: every spell the character can cast, grouped by its base rank.
function rows() {
  const out = []
  for (const c of sp.casters) {
    if (c.type === 'unsupported') { c.readonly.forEach((n) => out.push({ n, r: spellInfo(n)?.r ?? 1, c, kind: 'ro' })); continue }
    c.cantrips.forEach((n) => out.push({ n, r: 0, c, kind: 'cantrip' }))
    if (c.type === 'prepared') for (const r of casterRanks(c)) for (let i = 0; i < slotCount(c, r); i++) { const n = c.prep[r]?.[i]; if (n) out.push({ n, r, c, kind: 'prep', i }) }
    else for (const r of casterRanks(c)) (c.rep[r] || []).forEach((n) => out.push({ n, r, c, kind: 'rep' }))
  }
  return out
}
const group = (r) => rows().filter((x) => x.r === r)
const heights = (row) => { const out = []; for (const r of casterRanks(row.c)) if (r > row.r && (row.c.sig?.[row.r] === row.n)) out.push(r); return out }
const hRemaining = (c, r) => slotCount(c, r) - usedAt(c, r)
</script>
<template>
  <div>
    <q-btn-toggle v-model="mode" no-caps unelevated dense spread toggle-color="primary" color="grey-9" class="q-mb-sm" :options="[{ label: 'Play (cast)', value: 'play', icon: 'bolt' }, { label: 'Prepare (build)', value: 'prep', icon: 'edit_note' }]" />
    <template v-if="mode === 'play'">
      <div v-for="r in [0, 1, 2, 3]" :key="r" class="cc-card q-mb-sm">
        <div class="cc-label row items-center"><span class="col">{{ rl(r) }}</span>
          <template v-if="r > 0"><span v-for="c in sp.casters.filter((x) => x.slots[r] && x.type !== 'prepared' && x.type !== 'unsupported')" :key="c.key" class="row items-center q-ml-md no-wrap"><span class="text-caption q-mr-xs text-grey-5">{{ c.name.split(' ')[0] }}</span><CritcrafterUsageBoxes :used="usedAt(c, r)" :max="slotCount(c, r)" label="slots" @cycle="castSlot(c, r)" /></span></template></div>
        <q-list dense separator><q-item v-for="(x, k) in group(r)" :key="x.n + k">
          <q-item-section>{{ x.n }}<q-item-label caption>{{ x.c.name }}<template v-if="x.kind === 'rep' && x.c.sig?.[r] === x.n"> · signature</template></q-item-label></q-item-section>
          <q-item-section side v-if="x.kind === 'cantrip'" class="text-grey-6">at will</q-item-section>
          <q-item-section side v-else-if="x.kind === 'prep'"><q-btn dense flat no-caps :color="sp.used[`${x.c.key}:${x.r}:${x.i}`] ? 'grey' : 'primary'" :icon="sp.used[`${x.c.key}:${x.r}:${x.i}`] ? 'check_box' : 'bolt'" :label="sp.used[`${x.c.key}:${x.r}:${x.i}`] ? 'Cast' : 'Cast'" @click="castSlot(x.c, x.r, x.i)" /></q-item-section>
          <q-item-section side v-else-if="x.kind === 'rep'"><div class="row no-wrap items-center"><q-btn dense flat no-caps color="primary" icon="bolt" label="Cast" :disable="hRemaining(x.c, r) <= 0" @click="castSlot(x.c, r)" />
            <q-btn v-if="heights(x).length" dense flat no-caps icon="arrow_drop_up" label="Heighten"><q-menu><q-list dense><q-item v-for="h in heights(x)" :key="h" clickable v-close-popup :disable="hRemaining(x.c, h) <= 0" @click="castSlot(x.c, h)"><q-item-section>At rank {{ h }}</q-item-section><q-item-section side>{{ hRemaining(x.c, h) }} left</q-item-section></q-item></q-list></q-menu></q-btn></div></q-item-section>
          <q-item-section side v-else class="text-grey-6">read-only</q-item-section></q-item>
          <q-item v-if="r === 0 || r === 2"><q-item-section class="text-caption text-grey-6"><template v-if="r === 0"><span v-for="s in sp.focus.sources" :key="s.spell" class="q-mr-md">{{ s.spell }} (focus, {{ s.from }})</span></template><template v-else><span v-for="s in sp.innate.filter((i) => i.rank === 2)" :key="s.spell">{{ s.spell }} (innate, {{ s.from }})</span></template></q-item-section></q-item></q-list>
      </div>
      <div class="cc-card"><div class="cc-label row items-center"><span class="col">Focus pool</span><CritcrafterUsageBoxes :used="focusUsed()" :max="sp.focus.pool" label="focus points" @cycle="cycleFocus()" /></div>
        <div v-for="s in sp.innate.filter((i) => i.perDay)" :key="s.spell" class="row items-center"><span class="col">{{ s.spell }} (innate, per day)</span><CritcrafterUsageBoxes :used="sp.used['inn:' + s.spell] || 0" :max="s.perDay" label="per day" @cycle="cycleInnate(s)" /></div></div>
    </template>
    <template v-else>
      <div v-for="c in sp.casters" :key="c.key" class="cc-card q-mb-sm">
        <CasterHead :c="c" />
        <q-banner v-if="issuesOf(c).length" dense rounded class="bg-warning text-black q-my-sm"><div v-for="i in issuesOf(c)" :key="i">{{ i }}</div></q-banner>
        <div v-if="c.type === 'unsupported'" class="q-mt-sm text-grey-5">Kept as imported: {{ c.readonly.join(', ') }}. Nothing here is editable.</div>
        <template v-else>
          <div class="row items-center q-mt-sm"><span class="cc-label col">Cantrips {{ c.cantrips.length }}/{{ c.cantripSlots }}</span><q-btn dense flat icon="add" @click="open(c.key, 'cantrips', 0)" /></div>
          <div class="row q-gutter-xs"><q-chip v-for="(n, i) in c.cantrips" :key="n" dense removable @remove="removeSpell(c, 'cantrips', 0, i)">{{ n }}</q-chip></div>
          <div v-for="r in casterRanks(c)" :key="r" class="q-mt-sm"><div class="cc-label">{{ rl(r) }} · {{ c.type === 'prepared' ? slotCount(c, r) + ' slots' : (c.rep[r] || []).length + '/' + c.repSize[r] + ' known' }}</div>
            <div v-if="c.type === 'prepared'" class="row q-gutter-xs"><q-chip v-for="i in slotCount(c, r)" :key="i" dense clickable :outline="!c.prep[r]?.[i - 1]" :color="c.prep[r]?.[i - 1] ? 'grey-9' : 'warning'" :text-color="c.prep[r]?.[i - 1] ? 'white' : 'black'" :removable="!!c.prep[r]?.[i - 1]" @remove="removeSpell(c, 'prep', r, i - 1)" @click="open(c.key, 'prep', r, i - 1)">{{ c.prep[r]?.[i - 1] || 'empty slot' }}</q-chip></div>
            <div v-else class="row q-gutter-xs items-center"><q-chip v-for="(n, i) in c.rep[r] || []" :key="n" dense removable :icon="c.sig?.[r] === n ? 'star' : undefined" clickable @click="toggleSignature(c, r, n)" @remove="removeSpell(c, 'rep', r, i)">{{ n }}<q-tooltip>Click to toggle signature</q-tooltip></q-chip><q-btn dense flat icon="add" @click="open(c.key, 'rep', r)" /></div></div>
          <div v-if="c.type === 'prepared'" class="q-mt-sm"><div class="row items-center"><span class="cc-label col">Spellbook {{ c.book.length }}</span><q-btn dense flat icon="add" @click="open(c.key, 'book', null)" /></div><div class="text-caption text-grey-5">{{ c.book.join(', ') }}</div></div>
        </template>
      </div>
    </template>
  </div>
</template>
