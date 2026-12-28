<script setup>
// #673: picks a rune for one slot (fundamental, reinforcing or property). Same picker rules as everywhere:
// ineligible entries (above your level, uncommon, wrong kind of item, already on it, can't afford) are hidden until
// "Show ineligible", and say why. "Give for free" (next to it, under the search bar) adds the rune without paying; off,
// the rune is bought at its price. No Craft option (owner): crafters give themselves the rune and keep their own books.
// An upgrade costs the difference. Energy-resistant asks for its damage type.
import { ref, computed } from 'vue'
import { state } from '../store/index.js'
import { money } from '../gear/gearData.js'
import { ENERGY } from '../../engine/index.js'
import { fullName, coinsCp } from '../gear/gear.js'
import { kindOf, isSpecific } from './runeRules.js'
import { usePickerKeys } from '../a11y/usePickerKeys.js'
import { vRoving } from '../a11y/roving.js'
import RuneTags from './RuneTags.vue'
import { rs, find, choices, etch, transfer, targets, runeName, fundFx } from './runes.js'
const p = rs.pick
const search = ref(null); const listEl = ref(null)
usePickerKeys({ search, list: listEl })
const it = computed(() => find(p.uid))
const k = kindOf(it.value)
const showBad = ref(false)
const free = ref(p.how === 'free')
const how = computed(() => (free.value ? 'free' : 'buy'))
const staged = ref(null)
const energy = ref(null)
const q = ref('')
const title = { pot: 'Potency rune', str: k === 'weapon' ? 'Striking rune' : 'Resilient rune', reinf: 'Reinforcing rune', props: 'Property rune' }[p.slot]
const all = computed(() => choices(it.value, p.slot, p.idx, how.value))
const list = computed(() => all.value.filter((r) => (showBad.value || !r.why) && (!q.value || r.name.toLowerCase().includes(q.value.toLowerCase()))))
// Everything hidden only because of coins: say so (Give for free and Show ineligible are right there; no shortcut buttons, owner).
const unaffordable = computed(() => how.value !== 'free' && !list.value.length && all.value.some((r) => r.struck.cost))
const pick = computed(() => all.value.find((r) => r.value === staged.value))
const value = computed(() => (pick.value?.energy ? (energy.value ? `${pick.value.name} (${energy.value})` : null) : staged.value))
// Runes waiting in runestones: moving one out is free and destroys the stone, unless the rune in the slot goes back into it.
const stones = computed(() => (p.idx != null ? [] : state.gear.filter((g) => g.kind === 'runestone' && g.stone?.k === k && g.stone.slot === p.slot)))
function stoneNote(g) {
  const plan = targets(g, p.slot, null).find((r) => r.uid === p.uid)
  if (!plan?.back) return 'In a runestone you carry: moving it out is free, and the stone is destroyed.'
  return `In a runestone you carry: swaps with ${plan.back}, which goes into the stone (${money(plan.cp)}).`
}
function fromStone(g) { transfer(g, p.slot, null, it.value); rs.pick = null }
const specificWarn = p.slot === 'props' && isSpecific(it.value)
function accept() {
  if (value.value == null) return
  etch(it.value, p.slot, value.value, how.value, p.idx ?? null)
  rs.pick = null
}
</script>
<template>
  <q-dialog :aria-label="title" :model-value="true" @hide="rs.pick = null">
    <q-card class="tt-dialog-card" style="width:560px;max-width:96vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">{{ title }}</div><div class="text-caption text-grey-5">{{ fullName(it) }} · level {{ state.level }} · coins {{ money(coinsCp()) }}</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="rs.pick = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pb-none">
        <q-banner v-if="specificWarn" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="warning" /></template>{{ it.nick || it.name }} is a specific magic item: it can't take property runes (GM Core p. 225). You can still add one; it will be flagged.</q-banner>
        <q-input ref="search" v-model="q" dense outlined clearable placeholder="Search runes" aria-label="Search runes" />
        <div class="row items-center q-gutter-md q-mt-xs"><q-toggle v-model="showBad" dense label="Show ineligible" /><q-toggle v-model="free" dense label="Give for free" /></div>
      </q-card-section>
      <q-list ref="listEl" v-roving role="group" aria-label="Runes" separator class="q-mt-sm" style="max-height:340px;overflow:auto">
        <q-item v-for="g in stones" :key="g.uid" clickable role="button" @click="fromStone(g)">
          <q-item-section avatar><span class="ep-rune text-deep-purple-3" aria-hidden="true">ᚱ</span></q-item-section>
          <q-item-section><q-item-label>{{ runeName(k, p.slot, g.stone.value) }}</q-item-label><q-item-label v-if="p.slot !== 'props'" caption>{{ fundFx(k, p.slot, g.stone.value) }}</q-item-label><q-item-label caption>{{ stoneNote(g) }}</q-item-label></q-item-section>
          <q-item-section side>free</q-item-section>
        </q-item>
        <q-item v-for="r in list" :key="r.value" :clickable="!r.current" :role="r.current ? 'note' : 'button'" :aria-pressed="r.current ? undefined : staged === r.value" :active="staged === r.value" active-class="bg-primary text-white" @click="!r.current && (staged = r.value, energy = null)" @dblclick="!r.current && (staged = r.value, !r.energy && accept())">
          <q-item-section><q-item-label><span :style="r.struck.name ? 'text-decoration:line-through' : ''">{{ r.name }}</span><RuneTags :r="r" /></q-item-label><q-item-label caption :class="staged === r.value ? 'text-white' : r.why ? 'text-warning' : 'text-grey-6'">{{ r.caption }}</q-item-label></q-item-section>
          <q-item-section side :class="staged === r.value ? 'text-white' : ''"><div class="text-right"><span :style="free || r.struck.cost ? 'text-decoration:line-through' : ''">{{ money(r.cost) }}</span><div v-if="r.cost !== r.price" class="text-caption">upgrade, price {{ money(r.price) }}</div></div></q-item-section>
          <q-item-section side><q-badge aria-hidden="true" color="blue-grey-8" :label="r.lvl" :style="r.struck.level ? 'text-decoration:line-through' : ''" /><span class="ep-sr">Level {{ r.lvl }}</span></q-item-section>
        </q-item>
        <q-item v-if="!list.length && !stones.length" role="status"><q-item-section class="text-grey-6">
          {{ unaffordable ? `Nothing you can afford: you have ${money(coinsCp())}.` : 'Nothing eligible.' }}
        </q-item-section></q-item>
      </q-list>
      <q-card-section v-if="pick?.energy" class="q-py-sm"><div class="text-caption text-grey-5 q-mb-xs">Damage type, chosen when it is etched</div>
        <q-btn-toggle v-model="energy" role="group" aria-label="Damage type" no-caps unelevated dense toggle-color="primary" color="grey-9" :options="ENERGY.map((e) => ({ label: e, value: e }))" />
        <div v-if="energy && it.runes.props.some((x, i) => i !== p.idx && x.endsWith(`(${energy})`))" class="text-caption text-amber-4 q-mt-xs"><q-icon name="warning" /> Already resistant to {{ energy }} from this armor: only the higher copy counts.</div></q-card-section>
      <q-card-actions class="q-px-md">
        <q-space />
        <q-btn unelevated no-caps color="primary" :disable="value == null" :label="(how === 'buy' ? 'Buy and etch' : 'Add') + (pick && how !== 'free' && pick.cost ? ' · ' + money(pick.cost) : '')" @click="accept" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
