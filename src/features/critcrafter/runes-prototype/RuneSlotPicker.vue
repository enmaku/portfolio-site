<script setup>
// PROTOTYPE (#673). Picks a rune for one slot (fundamental, reinforcing or property). Same picker rules as everywhere:
// ineligible entries (above your level, uncommon, wrong kind of item, already on it, can't afford) are hidden until
// "Show ineligible", and say why. How: Buy (pay the price), Craft (pay the price and etch it yourself; warned when the
// character can't craft magic items) or Free. An upgrade costs the difference. Energy-resistant asks for its damage type.
// In variant C (rs.pick.stage) the choice goes onto the work order instead of the item.
import { ref, computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { money, ENERGY } from '../gear-prototype/gearData.js'
import { fullName, coinsCp } from '../gear-prototype/gear.js'
import { kindOf, isSpecific } from './runeRules.js'
import { rs, find, choices, etch, transfer, HOW, HOW_TIP, canCraftMagic, runeName } from './runes.js'
const p = rs.pick
const it = computed(() => find(p.uid))
const k = kindOf(it.value)
const showBad = ref(false)
const how = ref(p.how || 'buy')
const staged = ref(null)
const energy = ref(null)
const q = ref('')
const title = { pot: 'Potency rune', str: k === 'weapon' ? 'Striking rune' : 'Resilient rune', reinf: 'Reinforcing rune', props: 'Property rune' }[p.slot]
const all = computed(() => choices(it.value, p.slot, p.idx, how.value))
const list = computed(() => all.value.filter((r) => (showBad.value || !r.why) && (!q.value || r.name.toLowerCase().includes(q.value.toLowerCase()))))
// Everything hidden only because of coins: say so, and offer Free in one click.
const unaffordable = computed(() => how.value !== 'free' && !list.value.length && all.value.some((r) => r.why.startsWith('Costs')))
const pick = computed(() => all.value.find((r) => r.value === staged.value))
const value = computed(() => (pick.value?.energy ? (energy.value ? `${pick.value.name} (${energy.value})` : null) : staged.value))
// Runes waiting in runestones: moving one out is free (the stone is destroyed).
const stones = computed(() => (p.stage || p.idx != null ? [] : state.gear.filter((g) => g.kind === 'runestone' && g.stone?.k === k && g.stone.slot === p.slot)))
function fromStone(g) { transfer(g, p.slot, null, it.value); rs.pick = null }
const specificWarn = p.slot === 'props' && isSpecific(it.value)
function accept() {
  if (value.value == null) return
  if (p.stage) rs.order.push({ op: 'etch', uid: it.value.uid, slot: p.slot, idx: p.idx ?? null, value: value.value, how: how.value, cost: how.value === 'free' ? 0 : pick.value.cost, label: `${pick.value.cost && p.idx != null ? 'Replace with' : 'Etch'} ${runeName(k, p.slot, value.value)}` })
  else etch(it.value, p.slot, value.value, how.value, p.idx ?? null)
  rs.pick = null
}
</script>
<template>
  <q-dialog :model-value="true" @hide="rs.pick = null">
    <q-card class="tt-dialog-card" style="width:560px;max-width:96vw">
      <q-card-section class="row items-center no-wrap q-pb-none">
        <div class="col"><div class="text-h6">{{ title }}</div><div class="text-caption text-grey-5">{{ fullName(it) }} · level {{ state.level }} · coins {{ money(coinsCp()) }}</div></div>
        <q-btn flat round dense icon="close" @click="rs.pick = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pb-none">
        <q-banner v-if="specificWarn" dense rounded class="bg-grey-9 text-amber-4 q-mb-sm"><template #avatar><q-icon name="warning" /></template>{{ it.name }} is a specific magic item: it can't take property runes (GM Core p. 225). You can still add one; it will be flagged.</q-banner>
        <div class="row items-center q-gutter-sm no-wrap"><q-input v-model="q" dense outlined clearable placeholder="Search runes" class="col" /><q-toggle v-model="showBad" dense label="Show ineligible" /></div>
      </q-card-section>
      <q-list separator class="q-mt-sm" style="max-height:340px;overflow:auto">
        <q-item v-for="g in stones" :key="g.uid" clickable @click="fromStone(g)">
          <q-item-section avatar><span class="ep-rune text-deep-purple-3" aria-hidden="true">ᚱ</span></q-item-section>
          <q-item-section><q-item-label>{{ runeName(k, p.slot, g.stone.value) }}</q-item-label><q-item-label caption>In a runestone you carry: moving it out is free, and the stone is destroyed.</q-item-label></q-item-section>
          <q-item-section side>free</q-item-section>
        </q-item>
        <q-item v-for="r in list" :key="r.value" clickable :active="staged === r.value" active-class="bg-primary text-white" @click="staged = r.value; energy = null" @dblclick="staged = r.value; !r.energy && accept()">
          <q-item-section><q-item-label>{{ r.name }}</q-item-label><q-item-label caption :class="staged === r.value ? 'text-white' : r.why ? 'text-warning' : 'text-grey-6'">{{ r.why || r.fx || '' }}</q-item-label></q-item-section>
          <q-item-section side :class="staged === r.value ? 'text-white' : ''"><div class="text-right">{{ money(r.cost) }}<div v-if="r.cost !== r.price" class="text-caption">upgrade, price {{ money(r.price) }}</div></div></q-item-section>
          <q-item-section side><q-badge color="blue-grey-8" :label="r.lvl" /></q-item-section>
        </q-item>
        <q-item v-if="!list.length && !stones.length"><q-item-section class="text-grey-6">
          <div>{{ unaffordable ? `Nothing you can afford to buy: you have ${money(coinsCp())}.` : 'Nothing eligible.' }}</div>
          <div class="row q-gutter-sm q-mt-xs"><q-btn v-if="unaffordable" outline dense no-caps color="primary" label="Add it free instead" @click="how = 'free'" /><q-btn outline dense no-caps color="primary" label="Show ineligible" @click="showBad = true" /></div>
        </q-item-section></q-item>
      </q-list>
      <q-card-section v-if="pick?.energy" class="q-py-sm"><div class="text-caption text-grey-5 q-mb-xs">Damage type, chosen when it is etched</div>
        <q-btn-toggle v-model="energy" no-caps unelevated dense toggle-color="primary" color="grey-9" :options="ENERGY.map((e) => ({ label: e, value: e }))" />
        <div v-if="energy && it.runes.props.some((x, i) => i !== p.idx && x.endsWith(`(${energy})`))" class="text-caption text-amber-4 q-mt-xs"><q-icon name="warning" /> Already resistant to {{ energy }} from this armor: only the higher copy counts.</div></q-card-section>
      <q-card-section v-if="how === 'craft' && !canCraftMagic()" class="q-py-none"><div class="text-caption text-amber-4"><q-icon name="warning" /> Etching runes needs magical crafting and the rune's formula; this character has neither. Allowed, and listed under Needs attention.</div></q-card-section>
      <q-card-actions class="q-px-md">
        <q-btn-toggle v-model="how" no-caps unelevated dense toggle-color="primary" color="grey-9" :options="HOW" />
        <span class="text-caption text-grey-6 q-ml-sm" style="max-width:190px;line-height:1.2">{{ HOW_TIP[how] }}</span>
        <q-space />
        <q-btn unelevated no-caps color="primary" :disable="value == null" :label="(p.stage ? 'Add to work order' : how === 'buy' ? 'Buy and etch' : how === 'craft' ? 'Etch' : 'Add') + (pick && how !== 'free' && pick.cost ? ' · ' + money(pick.cost) : '')" @click="accept" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
