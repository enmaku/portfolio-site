<script setup>
// PROTOTYPE (#668). One item's details and edits: quantity, where it is, state toggles, runes, contents, spellcasting
// source (staff / wand), sell and delete. Opened by clicking an item row in variants A and C (B edits on the card).
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import { state } from '../editor-prototype/store.js'
import { money } from './gearData.js'
import BulkVal from './BulkVal.vue'
import { gs, cat, fullName, setQty, moveItem, containers, contents, sellItem, removeItem, isCaster, itemMagic, noSourceWhy, bulkOf, containerLoad, destName, setNick } from './gear.js'
import EquipControls from './EquipControls.vue'
import { takesRunes } from '../runes-prototype/runeRules.js' // #673
const $q = useQuasar()
const it = computed(() => state.gear.find((g) => g.uid === gs.detail))
const c = computed(() => (it.value ? cat(it.value) : {}))
const stacks = computed(() => !!(c.value.stack || c.value.cat === 'Consumables' || it.value?.qty > 1))
const dests = computed(() => [{ label: 'Carried (loose)', value: null }, ...containers().filter((x) => x.uid !== it.value?.uid).map((x) => ({ label: 'In ' + x.name, value: x.uid })), { label: 'Not carried (stash)', value: 'stash' }])
const where = computed({ get: () => it.value.in ?? null, set: (v) => moveItem(it.value, v) })
function sell() { const n = it.value.qty; $q.dialog({ title: 'Sell', message: `Sell ${n > 1 ? n + ' × ' : ''}${it.value.name} for ${money(Math.floor((c.value.price || 0) / 2) * n)} (half price)?`, cancel: true, ok: { label: 'Sell', flat: true }, dark: true }).onOk(() => sellItem(it.value)) }
function del() { $q.dialog({ title: 'Delete item', message: `Delete ${it.value.name}${contents(it.value).length ? '? What is inside stays, loose' : ''}? No coins come back.`, cancel: true, ok: { label: 'Delete', color: 'negative', flat: true }, dark: true }).onOk(() => removeItem(it.value)) }
function openSpells() { state.refTabReq = 'Spells'; gs.detail = null }
</script>
<template>
  <q-dialog :model-value="!!it" @hide="gs.detail = null">
    <q-card v-if="it" class="tt-dialog-card" style="width:560px;max-width:96vw">
      <q-card-section class="row items-start no-wrap q-pb-sm">
        <div class="col">
          <div class="text-h6">{{ fullName(it) }}</div>
          <div class="text-caption text-grey-5">{{ it.unsupported ? 'Unsupported entry, kept as imported' : `Item ${c.lvl} · ${c.cat} · ${money(c.price)}` }}<template v-if="!it.unsupported"> · <BulkVal :v="c.bulk" /></template><span v-if="it.imported"> · imported</span></div>
        </div>
        <q-btn flat round dense icon="close" @click="gs.detail = null"><q-tooltip>Close</q-tooltip></q-btn>
      </q-card-section>
      <q-card-section class="q-pt-none">
        <q-input :model-value="it.nick || ''" dense outlined clearable debounce="600" label="Nickname" :placeholder="it.name" :hint="it.nick ? `Shown everywhere in place of ${it.name}` : 'Optional. Shown everywhere in place of the item\'s name.'" class="q-mb-md" @update:model-value="setNick(it, $event)" />
        <q-banner v-if="it.unsupported" dense rounded class="bg-grey-9 text-warning q-mb-sm"><template #avatar><q-icon name="extension" /></template>{{ it.unsupported }} is outside the rules bundle. It is kept as Pathbuilder sent it and written back on export; the editor has no numbers for it.</q-banner>
        <div v-if="c.traits?.length" class="q-mb-xs"><q-chip v-for="t in c.traits" :key="t" dense outline size="sm">{{ t }}</q-chip></div>
        <div v-if="c.fx" class="text-grey-4 q-mb-md">{{ c.fx }}</div>
        <div class="row items-center q-gutter-sm q-mb-md no-wrap">
          <!-- #673 (owner): quantity only on consumables and other stackables; anything already more than one keeps it. -->
          <div v-if="stacks" class="row items-center no-wrap"><q-btn dense flat round icon="remove" :disable="it.qty <= 1" @click="setQty(it, it.qty - 1)" /><div class="text-h6 q-px-xs" style="min-width:32px;text-align:center">{{ it.qty }}</div><q-btn dense flat round icon="add" @click="setQty(it, it.qty + 1)" /></div>
          <q-select v-model="where" :options="dests" emit-value map-options dense outlined label="Where" class="col" />
          <!-- #673: Runes sits in the item's control row, between Where and the hands (owner); the glyph alone, no label. -->
          <q-btn v-if="takesRunes(it)" flat round dense color="deep-purple-3" aria-label="Runes" @click="gs.runes = it.uid; gs.detail = null"><span class="ep-rune" aria-hidden="true">ᚱ</span><q-tooltip>Runes</q-tooltip></q-btn>
          <EquipControls :it="it" size="28px" />
        </div>
        <div class="text-caption text-grey-5 q-mb-md">Counts <BulkVal :v="bulkOf(it)" /> where it is ({{ destName(it.in) }}).</div>
        <template v-if="c.container">
          <div class="cc-label">Contents · <BulkVal :v="containerLoad(it)" :max="c.container.cap" /><span v-if="c.container.extradimensional"> · contents don't count toward your Bulk</span><span v-else-if="c.container.wornIgnores"> · worn: first {{ c.container.wornIgnores }} Bulk don't count</span></div>
          <q-list dense class="q-mb-md"><q-item v-for="x in contents(it)" :key="x.uid" clickable @click="gs.detail = x.uid"><q-item-section>{{ fullName(x) }}</q-item-section><q-item-section side>{{ x.qty > 1 ? '×' + x.qty : '' }}</q-item-section></q-item>
            <q-item v-if="!contents(it).length"><q-item-section class="text-grey-6">Empty.</q-item-section></q-item></q-list>
        </template>
        <template v-if="isCaster(it)">
          <div class="cc-label row items-center no-wrap">Spellcasting · {{ itemMagic(it).kind === 'wand' ? 'wand' : 'staff' }}, {{ itemMagic(it).tradition }}<q-btn v-if="state.options.attachSpells" flat round dense size="xs" icon="edit" class="q-ml-xs" aria-label="Edit spells" @click="gs.attach = it.uid; gs.detail = null"><q-tooltip>Edit spells</q-tooltip></q-btn></div>
          <div class="text-grey-4 q-mb-xs">{{ itemMagic(it).spells.map((x) => x.n).join(', ') }}</div>
          <div class="row items-center q-mb-md">
            <q-icon :name="noSourceWhy(it) ? 'link_off' : 'bolt'" :color="noSourceWhy(it) ? 'grey-6' : 'amber'" class="q-mr-sm" />
            <div class="col" :class="noSourceWhy(it) ? 'text-grey-5' : ''">{{ noSourceWhy(it) ? noSourceWhy(it) + ': not on the Spells tab.' : itemMagic(it).kind === 'wand' ? 'On the Spells tab, under Wands.' : 'On the Spells tab as its own section.' }}</div>
            <q-btn v-if="!noSourceWhy(it)" flat dense no-caps color="primary" icon-right="open_in_new" label="Spells tab" @click="openSpells" />
          </div>
        </template>
      </q-card-section>
      <q-card-actions class="q-px-md q-pb-md">
        <q-btn v-if="!it.unsupported && c.price" flat no-caps icon="sell" label="Sell (half price)" @click="sell" />
        <q-space />
        <q-btn flat round icon="delete" color="negative" @click="del"><q-tooltip>Delete</q-tooltip></q-btn>
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>
