<script setup>
// PROTOTYPE (#668), take C "Ledger": the inventory as one dense table you edit in place, like a spreadsheet. An add row at the
// top searches the catalogue as you type (no dialog; the picker is still one click away for browsing). Quantity, where it
// is and the state toggles are edited right in the row; the name opens the item's details for runes. Totals and the coin
// ledger (every purchase and sale) sit under the table.
import { ref, computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { CATALOG, money } from './gearData.js'
import BulkVal from './BulkVal.vue'
import { gs, cat, containers, bulkOf, setQty, moveItem, addItem, runeLabel } from './gear.js'
import GearSummary from './GearSummary.vue'
import EquipControls from './EquipControls.vue'
const pick = ref(null); const opts = ref([]); const mode = ref('buy'); const qty = ref(1)
function filter(val, update) {
  update(() => {
    const n = val.trim().toLowerCase()
    const hits = n ? CATALOG.filter((e) => e.name.toLowerCase().includes(n) && e.lvl <= state.level && e.rarity === 'common') : CATALOG.filter((e) => !e.generated && e.lvl <= state.level)
    opts.value = hits.sort((a, b) => (a.generated ? 1 : 0) - (b.generated ? 1 : 0) || a.name.localeCompare(b.name)).slice(0, 40)
  })
}
function add() { if (!pick.value) return; addItem(pick.value.id, { qty: qty.value, buy: mode.value === 'buy' }); pick.value = null; qty.value = 1 }
const sortKey = ref('where')
const ORDER = (g) => (g.in === 'stash' ? 3 : g.on || g.worn || g.invested ? 0 : g.in ? 2 : 1)
const rows = computed(() => [...state.gear].sort((a, b) => (sortKey.value === 'name' ? a.name.localeCompare(b.name) : sortKey.value === 'bulk' ? bulkOf(b) - bulkOf(a) : ORDER(a) - ORDER(b) || String(a.in).localeCompare(String(b.in)) || a.name.localeCompare(b.name))))
const dests = computed(() => [{ label: 'Carried', value: null }, ...containers().map((x) => ({ label: x.name, value: x.uid })), { label: 'Not carried', value: 'stash' }])
const worth = computed(() => state.gear.reduce((n, g) => n + (cat(g).price || 0) * g.qty, 0))
</script>
<template>
  <div>
    <div class="q-mb-sm">
      <q-select v-model="pick" :options="opts" option-label="name" use-input hide-selected fill-input input-debounce="0" dense outlined placeholder="Add an item: type to search the catalogue" @filter="filter">
        <template #prepend><q-icon name="add" /></template>
        <template #option="{ itemProps, opt }"><q-item v-bind="itemProps" dense><q-item-section><q-item-label>{{ opt.name }}</q-item-label><q-item-label caption>{{ opt.cat }} · <BulkVal :v="opt.bulk" /></q-item-label></q-item-section><q-item-section side>{{ money(opt.price) }}</q-item-section><q-item-section side><q-badge color="blue-grey-8" :label="opt.lvl" /></q-item-section></q-item></template>
        <template #no-option><q-item><q-item-section class="text-grey-6">No eligible match. Browse everything with the catalogue button.</q-item-section></q-item></template>
      </q-select>
      <div class="row items-center no-wrap q-gutter-sm q-mt-xs">
      <q-input v-model.number="qty" type="number" min="1" dense outlined style="width:56px" />
      <q-btn-toggle v-model="mode" dense no-caps unelevated toggle-color="primary" color="grey-9" :options="[{ label: 'Buy', value: 'buy' }, { label: 'Free', value: 'free' }]" />
      <q-btn unelevated dense no-caps color="primary" :disable="!pick" :label="pick && mode === 'buy' ? 'Buy ' + money(pick.price * qty) : 'Add'" @click="add" />
      <q-space /><q-btn flat dense round icon="manage_search" @click="gs.picker = { mode }"><q-tooltip>Browse the whole catalogue</q-tooltip></q-btn>
      </div>
    </div>
    <q-markup-table dense flat separator="horizontal" class="bg-transparent ep-ledger">
      <thead><tr>
        <th class="text-left cursor-pointer" @click="sortKey = 'name'">Item<q-icon v-if="sortKey === 'name'" name="arrow_drop_down" /></th>
        <th class="text-center">Qty</th>
        <th class="text-right cursor-pointer" @click="sortKey = 'bulk'">Bulk<q-icon v-if="sortKey === 'bulk'" name="arrow_drop_down" /></th>
        <th class="text-left cursor-pointer" @click="sortKey = 'where'">Where<q-icon v-if="sortKey === 'where'" name="arrow_drop_down" /></th>
        <th class="text-left">State</th>
      </tr></thead>
      <tbody>
        <tr v-for="g in rows" :key="g.uid" :class="g.in === 'stash' ? 'text-grey-6' : ''">
          <td class="text-left cursor-pointer" style="max-width:150px" @click="gs.detail = g.uid">
            <div class="ellipsis" :class="g.unsupported ? 'text-warning' : ''"><q-icon v-if="g.unsupported" name="extension" class="q-mr-xs" />{{ g.nick || g.name }}</div>
            <div class="text-caption ellipsis"><span v-if="runeLabel(g)" class="text-deep-purple-3">{{ runeLabel(g) }} · </span><span class="text-grey-6">{{ g.id ? money((cat(g).price || 0) * g.qty) : 'no price' }}</span></div>
          </td>
          <td class="text-center" style="white-space:nowrap"><q-btn dense flat round size="xs" icon="remove" :disable="g.qty <= 1" @click="setQty(g, g.qty - 1)" />{{ g.qty }}<q-btn dense flat round size="xs" icon="add" @click="setQty(g, g.qty + 1)" /></td>
          <td class="text-right"><BulkVal :v="bulkOf(g)" bare /></td>
          <td class="text-left"><q-select :model-value="g.in ?? null" :options="dests.filter((d) => d.value !== g.uid)" emit-value map-options dense borderless options-dense style="width:96px" @update:model-value="(v) => moveItem(g, v)" /></td>
          <td class="text-left"><EquipControls :it="g" size="18px" hide-hands /></td>
        </tr>
      </tbody>
    </q-markup-table>
    <div class="cc-card q-mt-sm"><GearSummary /><div class="text-caption text-grey-5 q-mt-xs">{{ state.gear.length }} entries · worth {{ money(worth) }} at full price</div></div>
    <q-expansion-item dense dark class="cc-card q-mt-sm" label="Coin ledger" :caption="gs.log.length ? gs.log.length + ' this session' : 'No purchases or sales yet'">
      <q-list dense><q-item v-for="(l, i) in gs.log" :key="i"><q-item-section>{{ l.what }}</q-item-section><q-item-section side :class="l.cp < 0 ? 'text-warning' : 'text-positive'">{{ l.cp < 0 ? '' : '+' }}{{ money(l.cp) }}</q-item-section></q-item></q-list>
    </q-expansion-item>
  </div>
</template>
