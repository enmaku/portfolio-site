<script setup>
// #668: one item's details and edits: quantity, where it is, state toggles, runes, contents, spellcasting
// source (staff / wand), sell and delete. Opened by clicking an item row.
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import { state } from '../store/index.js'
import { money } from './gearData.js'
import BulkVal from './BulkVal.vue'
import { gs, cat, fullName, setQty, moveItem, contents, sellItem, removeItem, itemMagic, noSourceWhy, bulkOf, containerLoad, setNick, valueOf, sellPrice, shown, choicesOf, chooseForItem, snareDcOf, whereOf, whereOptions, whereName, flagWhy, deleteMessage, apexNote } from './gear.js'
import EquipControls from './EquipControls.vue'
import { takesRunes } from '../runes/runeRules.js' // #673
const $q = useQuasar()
const it = computed(() => state.gear.find((g) => g.uid === gs.detail))
const c = computed(() => (it.value ? cat(it.value) : {}))
const showQty = computed(() => !!it.value.stackable)
const val = computed(() => (it.value ? valueOf(it.value) : { cp: 0, level: 0, lines: [] }))
const dests = computed(() => (it.value ? whereOptions(it.value) : []))
const choices = computed(() => (it.value ? choicesOf(it.value) : []))
const snare = computed(() => (it.value ? snareDcOf(it.value) : null))
const flag = computed(() => (it.value ? flagWhy(it.value) : ''))
const where = computed({ get: () => (it.value ? whereOf(it.value) : null), set: (v) => { if (v !== 'in-use') moveItem(it.value, v) } })
function sell() { const n = it.value.qty; $q.dialog({ title: 'Sell', message: `Sell ${n > 1 ? n + ' × ' : ''}${shown(it.value)} for ${money(sellPrice(it.value))} (half its value)?`, cancel: true, ok: { label: 'Sell', flat: true }, dark: true }).onOk(() => sellItem(it.value)) }
function del() { $q.dialog({ title: 'Delete item', message: deleteMessage(it.value), cancel: true, ok: { label: 'Delete', color: 'negative', flat: true }, dark: true }).onOk(() => removeItem(it.value)) }
function openSpells() { state.refTabReq = 'Spells'; gs.detail = null }
import { ro } from '../viewerLink/view.js' // #709
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-dialog :aria-label="it ? fullName(it) : 'Item'" :model-value="!!it" @hide="gs.detail = null">
    <q-card v-if="it" class="tt-dialog-card" style="width:560px;max-width:96vw">
      <q-card-section class="row items-start no-wrap q-pb-sm">
        <div class="col">
          <div class="text-h6">{{ fullName(it) }}<span v-if="ro && it.qty > 1" class="text-grey-5"> × {{ it.qty }}</span></div>
          <div class="text-caption text-grey-5"><template v-if="it.unsupported">Unsupported entry, kept as imported</template><template v-else-if="it.unresolved">Not in the rules data any more</template><template v-else><template v-if="it.nick">{{ it.name }} · </template>Item {{ val.level }} · {{ c.cat }} · <span :class="{ 'rn-value': val.lines.length > 1 }">{{ money(val.cp) }}<q-tooltip v-if="val.lines.length > 1" anchor="bottom left" self="top left" class="text-body2" style="min-width:240px;background:#1e1e1e;border:1px solid rgba(255,255,255,.2);opacity:1">
              <div v-for="(l, i) in val.lines" :key="i" class="row no-wrap"><span class="col q-pr-md">{{ l.label }}</span><span class="text-grey-5 q-pr-sm">{{ l.lvl ? 'lvl ' + l.lvl : '' }}</span><span>{{ money(l.cp) }}</span></div>
              <div class="row no-wrap text-weight-bold q-mt-xs" style="border-top:1px solid rgba(255,255,255,.25)"><span class="col">Value · item {{ val.level }}</span><span>{{ money(val.cp) }}</span></div>
            </q-tooltip></span></template><template v-if="!it.unsupported"> · <BulkVal :v="c.bulk" /></template><span v-if="it.imported && !ro"> · imported</span></div>
        </div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="gs.detail = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pt-none">
        <div data-edit><q-input :model-value="it.nick || ''" dense outlined clearable debounce="600" label="Nickname" :placeholder="it.name" :hint="it.nick ? `Shown everywhere in place of ${it.name}` : 'Optional. Shown everywhere in place of the item\'s name.'" class="q-mb-md" @update:model-value="setNick(it, $event)" /></div>
        <q-banner v-if="it.unsupported" dense rounded class="bg-grey-9 text-info q-mb-sm"><template #avatar><q-icon name="extension" /></template>{{ it.unsupported }} is outside the rules bundle. It is kept as Pathbuilder sent it and written back on export; the editor has no numbers for it.</q-banner>
        <q-banner v-else-if="it.unresolved" dense rounded class="bg-grey-9 text-warning q-mb-sm"><template #avatar><q-icon name="warning" /></template>Not in the rules data any more. It is kept as it was saved; the editor has no numbers for it.</q-banner>
        <div v-if="flag" class="text-caption text-warning q-mb-sm"><q-icon name="flag" size="16px" class="q-mr-xs" />{{ flag }}</div>
        <div v-if="apexNote(it)" class="text-caption text-grey-4 q-mb-sm"><q-icon name="diamond" size="16px" class="q-mr-xs" />{{ apexNote(it) }}</div>
        <div v-if="c.traits?.length" class="q-mb-xs"><q-chip v-for="t in c.traits" :key="t" dense outline size="sm">{{ t }}</q-chip></div>
        <div v-if="c.fx" class="text-grey-4 q-mb-md" style="white-space:pre-line">{{ c.fx }}</div>
        <div v-if="snare" class="text-amber q-mb-md">When you set it: DC {{ snare }}</div>
        <div v-for="ch in choices" :key="ch.flag" data-edit><q-select :model-value="ch.value" :options="ch.options" emit-value map-options dense outlined clearable :label="ch.label" class="q-mb-md" @update:model-value="chooseForItem(it, ch.flag, $event)" /></div>
        <div class="row items-center q-gutter-sm q-mb-md no-wrap">
          <!-- #673 (owner): quantity only on consumables and other stackables; anything else is one row per item. -->
          <div v-if="showQty" data-edit class="row items-center no-wrap"><q-btn dense flat round icon="remove" aria-label="One fewer" :disable="it.qty <= 1" @click="setQty(it, it.qty - 1)" /><div class="text-h6 q-px-xs" style="min-width:32px;text-align:center" aria-live="polite">{{ it.qty }}</div><q-btn dense flat round icon="add" aria-label="One more" @click="setQty(it, it.qty + 1)" /></div>
          <div data-edit class="col"><q-select v-model="where" :options="dests" emit-value map-options dense outlined label="Where" /></div>
          <!-- #673: Runes sits in the item's control row, between Where and the hands (owner): glyph and label. -->
          <q-btn v-if="takesRunes(it)" data-edit flat dense no-caps color="deep-purple-3" class="q-px-sm" @click="gs.runes = it.uid; gs.detail = null"><span class="ep-rune q-mr-xs" aria-hidden="true">ᚱ</span>Runes</q-btn>
          <EquipControls :it="it" size="28px" />
        </div>
        <div v-if="!it.unresolved" class="text-caption text-grey-5 q-mb-md">Counts <BulkVal :v="bulkOf(it)" /> where it is ({{ whereName(it) }}).</div>
        <template v-if="c.container">
          <div class="cc-label">Contents · <BulkVal :v="containerLoad(it)" :max="c.container.cap" /><span v-if="c.container.extradimensional"> · contents don't count toward your Bulk</span><span v-else-if="c.container.wornIgnores"> · worn: first {{ c.container.wornIgnores }} Bulk don't count</span></div>
          <q-list v-roving role="group" dense class="q-mb-md"><q-item v-for="x in contents(it)" :key="x.uid" clickable role="button" @click="gs.detail = x.uid"><q-item-section>{{ fullName(x) }}</q-item-section><q-item-section side>{{ x.qty > 1 ? '×' + x.qty : '' }}</q-item-section></q-item>
            <q-item v-if="!contents(it).length" role="note"><q-item-section class="text-grey-6">Empty.</q-item-section></q-item></q-list>
        </template>
        <template v-if="itemMagic(it)">
          <div class="cc-label row items-center no-wrap">Spellcasting · {{ itemMagic(it).kind === 'wand' ? 'wand' : 'staff' }}{{ itemMagic(it).tradition ? `, ${itemMagic(it).tradition}` : '' }}<q-btn v-if="state.options.attachSpells || itemMagic(it).choose" data-edit flat round dense size="xs" icon="edit" class="q-ml-xs" aria-label="Edit spells" @click="gs.attach = it.uid; gs.detail = null"><q-tooltip>Edit spells</q-tooltip></q-btn></div>
          <div class="text-grey-4 q-mb-xs">{{ itemMagic(it).spells.map((x) => x.name).join(', ') }}</div>
          <div class="row items-center q-mb-md">
            <q-icon :name="noSourceWhy(it) ? 'link_off' : 'bolt'" :color="noSourceWhy(it) ? 'grey-6' : 'amber'" class="q-mr-sm" />
            <div class="col" :class="noSourceWhy(it) ? 'text-grey-5' : ''">{{ noSourceWhy(it) ? noSourceWhy(it) + ': not on the Spells tab.' : itemMagic(it).kind === 'wand' ? 'On the Spells tab, under Wands.' : 'On the Spells tab as its own section.' }}</div>
            <q-btn v-if="!noSourceWhy(it)" flat dense no-caps color="primary" icon-right="open_in_new" label="Spells tab" @click="openSpells" />
          </div>
        </template>
      </q-card-section>
      <q-card-actions data-edit class="q-px-md q-pb-md">
        <q-btn v-if="!it.unsupported && sellPrice(it)" flat no-caps icon="sell" :label="'Sell · ' + money(sellPrice(it))" @click="sell" />
        <q-space />
        <q-btn flat round icon="delete" color="negative" :aria-label="`Delete ${shown(it)}`" @click="del"><q-tooltip>Delete</q-tooltip></q-btn>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.rn-value { border-bottom: 1px dotted currentColor; cursor: help; }
</style>
