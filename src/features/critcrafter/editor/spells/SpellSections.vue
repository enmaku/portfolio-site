<script setup>
// #662: the viewer's structure (caster > rank > spells) with an Edit switch that turns every list into an editable one.
import { computed } from 'vue'
import CritcrafterUsageBoxes from '../../components/CritcrafterUsageBoxes.vue'
import CasterHead from './CasterHead.vue'
import GrantedHead from './GrantedHead.vue'
import { sp, slotCount, usedAt, casterRanks, castSlot, cycleFocus, cycleInnate, removeSpell, toggleSignature, isLocked, rl, isPrepared, cycleCharges, cycleWand, setCharges, setExtra, togglePrepared, removeFromBook, preparedCount, extraPrepared, heightenOptions, unprepareAt, spellbookByRank, isGranted, isSignature, isForToday, cycleExtra, pickDaily, clearDaily, toggleCrossblooded } from './spells.js'
import { ro } from '../viewerLink/view.js' // #974
const props = defineProps({ edit: Boolean })
// Preparing changes the character, so it belongs to play mode and to the owner only: on a read-only character the bolts are a picture.
const play = computed(() => !props.edit && !ro.value)
const open = (key, list, rank, idx) => (sp.pickFor = { key, list, rank, idx })
import HitButton from '../a11y/HitButton.vue'
import ReadButton from '../shell/ReadButton.vue'
const spell = (name) => ({ category: 'spell', name })
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <div v-roving role="group" aria-label="Spells" class="column q-gutter-y-sm">
    <q-expansion-item v-for="c in sp.casters" :key="c.key" default-opened dark class="cc-card cc-caster" header-class="text-subtitle1 ep-hitcard">
      <template #header="{ expanded }"><q-item-section><CasterHead :c="c" :edit="edit" :expanded="expanded" /></q-item-section></template>
      <div v-if="c.type === 'unsupported'" class="q-pa-sm"><q-banner dense rounded class="bg-grey-9">Unsupported caster, kept as imported. Spells show read-only; slots follow the import and can take a custom modifier.</q-banner>
        <div class="cc-label q-mt-sm">Spells (imported)</div><div>{{ c.spells.map((x) => x.n + (x.r ? ' (rank ' + x.r + ')' : '')).join(', ') || 'None' }}</div>
        <div v-for="r in casterRanks(c)" :key="r" class="row items-center q-mt-sm"><span class="col">{{ rl(r) }}</span><CritcrafterUsageBoxes data-play :style="edit ? 'visibility:hidden' : ''" :used="usedAt(c, r)" :max="slotCount(c, r)" label="slots" @cycle="castSlot(c, r)" /></div></div>
      <div v-else-if="c.fromWands" class="q-pa-sm">
        <q-list dense><q-item v-for="x in c.spells" :key="x.key">
          <q-item-section><q-item-label>{{ x.n }}</q-item-label><q-item-label caption class="text-grey-5">from your {{ x.wand.name }}, {{ x.wand.where }}</q-item-label></q-item-section>
          <q-item-section side><ReadButton :of="spell(x.n)" :name="x.n" /></q-item-section>
          <q-item-section side class="text-grey-5">{{ rl(x.r) }}</q-item-section>
          <q-item-section side><CritcrafterUsageBoxes data-play :style="edit ? 'visibility:hidden' : ''" :used="x.used" :max="x.max" label="uses" @cycle="cycleWand(x)" /></q-item-section>
        </q-item></q-list>
      </div>
      <div v-else-if="c.type === 'item'" class="q-pa-sm">
        <div class="row items-center" style="height:44px"><span class="col cc-label">{{ c.kind === 'staff' ? 'Charges' : 'Uses per day' }}</span>
          <q-input v-if="edit && c.custom" :model-value="c.charges" type="number" dense outlined min="1" debounce="500" :aria-label="c.kind === 'staff' ? 'Charges' : 'Uses per day'" style="width:70px" class="q-mr-sm" @update:model-value="(v) => v > 0 && setCharges(c, v)" />
          <CritcrafterUsageBoxes data-play v-else :used="c.spent" :max="c.charges" :label="c.kind === 'staff' ? 'charges' : 'uses'" @cycle="cycleCharges(c)" /></div>
        <div v-if="c.expend" class="row items-center q-mb-xs" style="height:44px"><span class="col text-grey-5">From {{ c.expend.spells === 1 ? 'a spell' : `up to ${c.expend.spells} spells` }} expended today, {{ c.expend.most }} at most</span>
          <q-input data-play :model-value="c.extra" type="number" dense outlined min="0" debounce="500" :aria-label="`${c.name}: charges from expended spells`" style="width:70px" @update:model-value="(v) => setExtra(c, v)" /></div>
        <q-list dense><q-item v-for="(x, i) in c.spells" :key="x.n + x.r" :data-row="edit && c.custom ? '' : null"><q-item-section>{{ x.n }}</q-item-section><q-item-section side><ReadButton :of="spell(x.n)" :name="x.n" /></q-item-section><q-item-section side class="text-grey-5">{{ rl(x.r) }}</q-item-section>
          <q-item-section v-if="edit && c.custom" side><q-btn dense flat round icon="delete" color="negative" :aria-label="`Delete ${x.n}`" @click="removeSpell(c, 'item', x.r, i)"><q-tooltip>Delete</q-tooltip></q-btn></q-item-section></q-item>
          <q-item v-if="!c.spells.length"><q-item-section class="text-grey-6">No spells yet.</q-item-section></q-item>
          </q-list>
      </div>
      <template v-else>
        <q-expansion-item default-opened dark expand-separator dense header-class="text-weight-medium ep-hitcard">
          <template #header="{ expanded }"><q-item-section><HitButton :aria-expanded="expanded">Cantrips · {{ c.custom ? c.cantrips.length : c.cantrips.length + '/' + c.cantripSlots }}</HitButton></q-item-section><q-item-section v-if="edit" side @click.stop @keyup.stop><q-btn dense flat round icon="add" aria-label="Add a cantrip" @click="open(c.key, 'cantrips', 0)"><q-tooltip>Add a cantrip</q-tooltip></q-btn></q-item-section></template>
          <q-list dense><q-item v-for="(n, i) in c.cantrips" :key="n + i" :data-row="edit ? '' : null"><q-item-section>{{ n }}</q-item-section><q-item-section side><ReadButton :of="spell(n)" :name="n" /></q-item-section><q-item-section v-if="!edit" side class="text-grey-6">at will</q-item-section>
            <q-item-section v-if="isForToday(c, 0, n)" side><q-chip dense outline>today</q-chip></q-item-section>
            <q-item-section v-if="isGranted(c, 0, n)" side><q-chip dense outline>granted</q-chip></q-item-section>
            <q-item-section v-if="edit && !isGranted(c, 0, n) && !isForToday(c, 0, n)" side><q-btn dense flat round icon="swap_horiz" :aria-label="`Swap ${n}`" @click="open(c.key, 'cantrips', 0, i)"><q-tooltip>Swap</q-tooltip></q-btn></q-item-section><q-item-section v-if="edit && !isGranted(c, 0, n) && !isForToday(c, 0, n)" side><q-btn dense flat round icon="delete" color="negative" :aria-label="`Delete ${n}`" @click="removeSpell(c, 'cantrips', 0, i)"><q-tooltip>Delete</q-tooltip></q-btn></q-item-section></q-item></q-list>
        </q-expansion-item>
        <q-expansion-item v-for="r in casterRanks(c)" :key="r" default-opened dark expand-separator dense header-class="text-weight-medium cc-rank-head ep-hitcard">
          <template #header="{ expanded }"><q-item-section><HitButton :aria-expanded="expanded">{{ rl(r) }}</HitButton><q-item-label caption>{{ c.type === 'prepared' ? preparedCount(c, r) + '/' + slotCount(c, r) + ' prepared' : (c.rep[r] || []).length + (c.custom ? '' : '/' + (c.repSize[r] ?? 0)) + ' known' }}</q-item-label></q-item-section>
            <q-item-section v-if="!edit" side @click.stop @keyup.stop><CritcrafterUsageBoxes data-play :used="usedAt(c, r)" :max="slotCount(c, r)" label="slots" @cycle="castSlot(c, r)" /></q-item-section></template>
          <q-list v-if="c.type === 'prepared'" :role="edit ? 'list' : 'group'" dense>
            <q-item v-if="heightenOptions(c, r).length" :role="edit ? 'listitem' : 'group'" class="text-caption text-grey-6"><q-item-section>{{ c.fromList ? 'Spells' : 'Spellbook' }}</q-item-section>
              <q-item-section side :style="edit ? 'visibility:hidden' : ''"><q-btn-dropdown data-edit data-playonly dense flat no-caps label="Prepared" :toggle-aria-label="`Rank ${r}: Prepared, prepare more`" class="text-grey-6 cc-prep-dd" menu-anchor="bottom right" menu-self="top right" :disable="edit"><q-list v-roving role="none" dense style="min-width:220px">
                <q-item v-if="heightenOptions(c, r).some((o) => o.base < r)" clickable role="menuitem" v-close-popup @click="open(c.key, 'heighten', r)"><q-item-section avatar style="min-width:0"><q-icon name="arrow_upward" color="primary" /></q-item-section><q-item-section>Heighten…</q-item-section></q-item>
                <q-item v-if="heightenOptions(c, r).some((o) => o.base === r)" clickable role="menuitem" v-close-popup @click="open(c.key, 'again', r)"><q-item-section avatar style="min-width:0"><q-icon name="add" color="primary" /></q-item-section><q-item-section>Prepare again…</q-item-section></q-item>
              </q-list></q-btn-dropdown></q-item-section><q-item-section v-if="edit" side style="width:32px"></q-item-section></q-item>
            <template v-for="n in spellbookByRank(c).find((g) => g.rank === r)?.names || []" :key="n"><q-item data-play :data-row="edit ? '' : null" :clickable="play" :role="play ? 'group' : 'listitem'" tabindex="-1" class="ep-hitcard" @click="play && togglePrepared(c, n)"><q-item-section :class="isPrepared(c, n) ? '' : 'text-grey-5'"><HitButton v-if="play" :aria-pressed="isPrepared(c, n)">{{ n }}</HitButton><span v-else>{{ n }}</span></q-item-section><q-item-section side><ReadButton :of="spell(n)" :name="n" /></q-item-section>
              <q-item-section side><div v-if="!edit" class="cc-bolt-box row flex-center" aria-hidden="true"><q-icon name="bolt" size="28px" class="cc-bolt" :class="isPrepared(c, n) ? 'cc-bolt--on' : 'cc-bolt--off'" /><q-tooltip>{{ play ? (isPrepared(c, n) ? 'Prepared: click to unprepare' : 'Click to prepare') : (isPrepared(c, n) ? 'Prepared' : 'Not prepared') }}</q-tooltip></div></q-item-section>
              <q-item-section v-if="c.fixed?.includes(n)" side><q-chip dense outline>granted</q-chip></q-item-section>
              <q-item-section v-else-if="edit" side><q-btn dense flat round icon="delete" color="negative" :aria-label="c.fromList ? `Delete ${n}` : `Delete ${n} from the spellbook`" @click.stop="removeFromBook(c, n)"><q-tooltip>{{ c.fromList ? 'Delete' : 'Delete from spellbook' }}</q-tooltip></q-btn></q-item-section></q-item>
              <q-item v-for="x in extraPrepared(c, r).filter((y) => y.again && y.n === n)" :key="'a' + x.i" data-play :clickable="play" :role="play ? 'group' : 'listitem'" tabindex="-1" @click="play && unprepareAt(c, r, x.i)" class="cc-again ep-hitcard"><q-item-section><HitButton v-if="play" :aria-pressed="true">{{ x.n }}</HitButton><span v-else>{{ x.n }}</span><span class="text-caption text-primary"> · prepared again</span></q-item-section><q-item-section side><ReadButton :of="spell(x.n)" :name="x.n" /></q-item-section>
                <q-item-section side><div v-if="!edit" class="cc-bolt-box row flex-center" aria-hidden="true"><q-icon name="bolt" size="28px" class="cc-bolt cc-bolt--on" /><q-tooltip>{{ play ? 'Prepared again in a rank ' + r + ' slot: click to unprepare' : 'Prepared again in a rank ' + r + ' slot' }}</q-tooltip></div></q-item-section></q-item></template>
            <q-item v-for="x in extraPrepared(c, r).filter((y) => !y.again)" :key="'x' + x.i" data-play :clickable="play" :role="play ? 'group' : 'listitem'" tabindex="-1" @click="play && unprepareAt(c, r, x.i)" class="ep-hitcard"><q-item-section><HitButton v-if="play" :aria-pressed="true">{{ x.n }}</HitButton><span v-else>{{ x.n }}</span><q-item-label caption class="text-primary"><q-icon name="arrow_upward" size="12px" />{{ x.again ? ' prepared again' : ' heightened from rank ' + x.base }}</q-item-label></q-item-section><q-item-section side><ReadButton :of="spell(x.n)" :name="x.n" /></q-item-section>
              <q-item-section side><div v-if="!edit" class="cc-bolt-box row flex-center" aria-hidden="true"><q-icon name="bolt" size="28px" class="cc-bolt cc-bolt--on" /><q-tooltip>{{ play ? 'Prepared in a rank ' + r + ' slot: click to unprepare' : 'Prepared in a rank ' + r + ' slot' }}</q-tooltip></div></q-item-section></q-item>
            </q-list>
          <q-list v-else dense><q-item v-for="(n, i) in c.rep[r] || []" :key="n" :data-row="edit ? '' : null"><q-item-section>{{ n }}</q-item-section><q-item-section side><ReadButton :of="spell(n)" :name="n" /></q-item-section>
            <q-item-section side><q-chip v-if="isSignature(c, r, n)" dense color="primary" text-color="white" icon="star">Signature<q-tooltip>Castable heightened at any rank</q-tooltip></q-chip></q-item-section>
            <q-item-section v-if="isGranted(c, r, n)" side><q-chip dense outline>granted</q-chip></q-item-section>
            <q-item-section v-if="isForToday(c, r, n)" side><q-chip dense outline>today</q-chip></q-item-section>
            <q-item-section v-if="edit && c.canSign !== false && !isLocked(c, r, n)" side><q-btn dense flat round :icon="isSignature(c, r, n) ? 'star' : 'star_border'" :aria-label="`${n}: signature spell`" :aria-pressed="isSignature(c, r, n)" @click="toggleSignature(c, r, n)"><q-tooltip>Signature spell</q-tooltip></q-btn></q-item-section>
            <q-item-section v-if="edit && !isGranted(c, r, n) && !isForToday(c, r, n)" side><q-btn dense flat round icon="delete" color="negative" :aria-label="`Delete ${n}`" @click="removeSpell(c, 'rep', r, i)"><q-tooltip>Delete</q-tooltip></q-btn></q-item-section></q-item>
            </q-list>
        </q-expansion-item>
        <q-list v-if="c.uses?.length || c.daily?.length" dense separator>
          <q-item v-for="x in c.uses" :key="x.key">
            <q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption class="text-grey-5">{{ x.hint }}</q-item-label></q-item-section>
            <q-item-section v-for="s in x.spells" :key="s.id" side><ReadButton :of="spell(s.name)" :name="s.name" /></q-item-section>
            <q-item-section side><CritcrafterUsageBoxes data-play :style="edit ? 'visibility:hidden' : ''" :used="x.used" :max="x.max" :label="`${x.name}, per day`" @cycle="cycleExtra(c, x)" /></q-item-section>
          </q-item>
          <q-item v-for="d in c.daily" :key="d.key">
            <q-item-section><q-item-label>{{ d.name }}: {{ d.spell ? d.spell.name + (d.spell.rank ? `, rank ${d.spell.rank}` : '') : 'no spell chosen' }}</q-item-label><q-item-label caption class="text-grey-5">{{ d.hint }}</q-item-label></q-item-section>
            <q-item-section v-if="d.spell" side><ReadButton :of="spell(d.spell.name)" :name="d.spell.name" /></q-item-section>
            <q-item-section side :style="edit ? 'visibility:hidden' : ''"><q-btn data-play dense flat no-caps label="Choose" :aria-label="`${d.name}: choose today's spell`" @click="pickDaily(c, d)" /></q-item-section>
            <q-item-section v-if="d.spell" side :style="edit ? 'visibility:hidden' : ''"><q-btn data-play dense flat round icon="delete" color="negative" :aria-label="`${d.name}: delete today's spell`" @click="clearDaily(c, d)"><q-tooltip>Delete</q-tooltip></q-btn></q-item-section>
          </q-item>
        </q-list>
        <div v-if="edit && c.crossblooded" role="group" :aria-label="c.crossblooded.name" class="q-px-md q-pb-sm">
          <div class="cc-label">{{ c.crossblooded.name }} · {{ c.crossblooded.chosen }}/{{ c.crossblooded.max }}</div>
          <div class="row q-col-gutter-x-md"><q-checkbox v-for="o in c.crossblooded.options" :key="o.id" dense class="col-6" :model-value="o.on" :label="o.name" :disable="!o.on && c.crossblooded.chosen >= c.crossblooded.max" @update:model-value="toggleCrossblooded(c, o)" /></div>
          <div v-if="!c.crossblooded.options.length" class="text-grey-6">Choose the second bloodline first.</div>
        </div>
      </template>
    </q-expansion-item>
    <div v-if="sp.thralls.length" class="cc-card"><div class="cc-label">Thralls · not pets</div>
      <q-list dense>
        <q-item v-for="t in sp.thralls" :key="t.key">
          <q-item-section>
            <q-item-label>{{ t.name }}</q-item-label>
            <q-item-label caption class="text-grey-5">Level {{ t.level }} · {{ t.hp }} HP · Speed {{ t.speed }} feet · {{ t.size }} · {{ t.traits }} · immune to {{ t.immunities }}</q-item-label>
            <q-item-label caption class="text-grey-5">Strike {{ t.attack === null ? '—' : (t.attack >= 0 ? '+' : '') + t.attack }} · {{ t.dice }}d6 {{ t.damage }} · lasts {{ t.duration }}</q-item-label>
            <q-item-label caption>{{ t.limit }}</q-item-label>
            <q-item-label v-for="a in t.also" :key="a" caption>{{ a }}</q-item-label>
            <q-item-label v-if="t.enhancement" caption class="text-grey-5">{{ t.enhancement.name }}: {{ t.enhancement.text }}</q-item-label>
            <q-item-label v-for="n in t.notes" :key="n" caption class="text-grey-5">{{ n }}</q-item-label>
            <q-item-label caption class="text-grey-6">{{ t.note }}</q-item-label>
          </q-item-section>
        </q-item>
      </q-list></div>
    <div class="cc-card"><div class="cc-label row items-center"><span class="col">Focus · pool {{ sp.focus.pool }}</span><CritcrafterUsageBoxes v-if="sp.focus.pool" data-play :style="edit ? 'visibility:hidden' : ''" :used="sp.focus.used" :max="sp.focus.pool" label="focus points" @cycle="cycleFocus()" /></div>
      <template v-for="g in sp.focus.sources" :key="g.key"><GrantedHead :g="g" :edit="edit" />
        <q-list dense><q-item v-for="s in g.spells" :key="s.id"><q-item-section>{{ s.n }}<q-item-label caption>{{ s.from }} · {{ s.cantrip ? 'cantrip, rank' : 'rank' }} {{ s.rank }}</q-item-label></q-item-section><q-item-section side><ReadButton :of="spell(s.n)" :name="s.n" /></q-item-section><q-item-section side><q-chip dense outline>granted</q-chip></q-item-section></q-item></q-list></template>
      <div v-if="!sp.focus.sources.length" class="q-px-md q-pb-sm text-grey-6">None.</div></div>
    <div class="cc-card"><div class="cc-label">Innate</div>
      <template v-for="g in sp.innate" :key="g.key"><GrantedHead :g="g" :edit="edit" />
        <q-list dense><q-item v-for="s in g.rows" :key="s.key + s.n + s.from + s.rank"><q-item-section>{{ s.n }}<q-item-label caption>{{ s.from }} · rank {{ s.rank }}{{ s.per ? ` · ${s.max} per ${s.per}` : '' }}</q-item-label></q-item-section><q-item-section side><ReadButton :of="spell(s.n)" :name="s.n" /></q-item-section>
          <q-item-section side><CritcrafterUsageBoxes data-play v-if="s.max" :style="edit ? 'visibility:hidden' : ''" :used="s.used" :max="s.max" :label="`${s.n}, per ${s.per}`" @cycle="cycleInnate(s)" /><span v-else class="text-grey-6">at will</span></q-item-section></q-item></q-list></template>
      <div v-if="!sp.innate.length" class="q-px-md q-pb-sm text-grey-6">None.</div></div>
  </div>
</template>

<style scoped>
/* The Prepared column dropdown keeps the caption size of the "Spellbook" label beside it. */
.cc-prep-dd { font-size: 0.75rem; font-weight: 400; letter-spacing: 0.0333em; min-height: 0; padding: 0 2px; }
/* Rank headers keep the height the slot boxes give them in play mode, so hiding the boxes in edit mode does not reflow. */
.cc-caster :deep(.q-item.cc-rank-head) { min-height: 52px; }
/* Same row height in view and edit mode, so toggling Edit does not reflow the list (edit buttons fit inside it). */
.cc-caster :deep(.q-item) { min-height: 40px; }
.cc-caster :deep(.q-item .q-btn) { margin-top: -4px; margin-bottom: -4px; }
/* The bolt is a picture: its row is the button. Same size as the round button it was. */
.cc-bolt-box { width: 34px; height: 34px; margin: -4px 0; font-size: 14px; }
/* Source headers: heavier name, a rule under the header separating it from its rank sections. */
.cc-caster :deep(> .q-expansion-item__container > .q-item) { border-bottom: 1px solid rgba(255, 255, 255, 0.18); padding-top: 10px; padding-bottom: 10px; }
.cc-caster :deep(.cc-source-name) { font-size: 18px; font-weight: 700; letter-spacing: 0.01em; }
/* Filled vs hollow bolt from the one filled Material glyph (the project loads no outlined icon font): hollow = transparent fill + outline stroke. */
.cc-bolt--on { color: #ffca28; filter: drop-shadow(0 0 4px rgba(255,202,40,.85)) drop-shadow(0 0 9px rgba(255,202,40,.45)); } /* #668: same glow as a live spell source in Gear */
.cc-bolt--off { color: transparent; -webkit-text-stroke: 1.5px #9e9e9e; }
</style>
