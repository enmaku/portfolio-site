<script setup>
// PROTOTYPE (#668), take B "Loadout and cards": what you have on you as slots at the top (two hands, body, shield, the ten
// investment slots), then a card per weapon, armor and shield with its runes edited right on the card, then the pack as a
// compact list with quantity steppers and a move menu. Buying is a shop with a cart: pick several things, see the total
// against your coins, check out once (made for spending starting money at creation).
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import { state, isWeapon, MAX_HANDS } from '../editor-prototype/store.js'
import { money } from './gearData.js'
import BulkVal from './BulkVal.vue'
import { gs, cat, fullName, containers, bulkOf, setQty, moveItem, removeItem, investedCount, INVEST_LIMIT, runeKind, checkout, coinsCp, destName } from './gear.js'
import GearSummary from './GearSummary.vue'
import EquipControls from './EquipControls.vue'
import RuneRow from './RuneRow.vue'
const $q = useQuasar()
const carriedNow = computed(() => state.gear.filter((g) => g.in !== 'stash'))
const held = computed(() => state.gear.filter((g) => (isWeapon(g) && g.on) || (g.kind === 'shield' && g.on && (!g.buckler || g.raised))))
const hands = computed(() => { const out = []; for (const g of held.value) for (let i = 0; i < (g.kind === 'shield' ? 1 : g.grip); i++) out.push(g); while (out.length < MAX_HANDS) out.push(null); return out.slice(0, MAX_HANDS) })
const body = computed(() => state.gear.find((g) => g.kind === 'armor' && g.on))
const shield = computed(() => state.gear.find((g) => g.kind === 'shield' && g.on))
const invested = computed(() => state.gear.filter((g) => g.invested))
const kit = computed(() => carriedNow.value.filter((g) => runeKind(g) || g.kind === 'shield'))
const pack = computed(() => state.gear.filter((g) => !kit.value.includes(g)))
const cartTotal = computed(() => gs.shop.reduce((n, x) => n + x.price * x.qty, 0))
const dests = computed(() => [{ label: 'Carried (loose)', value: null }, ...containers().map((x) => ({ label: 'In ' + x.name, value: x.uid })), { label: 'Not carried (stash)', value: 'stash' }])
function del(g) { $q.dialog({ title: 'Delete item', message: `Delete ${g.nick || g.name}? No coins come back.`, cancel: true, ok: { label: 'Delete', color: 'negative', flat: true }, dark: true }).onOk(() => removeItem(g)) }
</script>
<template>
  <div>
    <div class="cc-card q-mb-sm">
      <div class="cc-label">On you</div>
      <div class="ep-loadout">
        <div v-for="(h, i) in hands" :key="'h' + i" class="ep-slot" :class="{ 'ep-slot--on': h }" @click="h && (gs.detail = h.uid)"><q-icon name="pan_tool" size="16px" class="text-grey-5" /><div class="ep-slot__label">Hand {{ i + 1 }}</div><div class="ep-slot__item">{{ h ? fullName(h) : 'Empty' }}</div></div>
        <div class="ep-slot" :class="{ 'ep-slot--on': body }" @click="body && (gs.detail = body.uid)"><q-icon name="checkroom" size="16px" class="text-grey-5" /><div class="ep-slot__label">Body</div><div class="ep-slot__item">{{ body ? fullName(body) : 'Nothing' }}</div></div>
        <div class="ep-slot" :class="{ 'ep-slot--on': shield }" @click="shield && (gs.detail = shield.uid)"><q-icon name="shield" size="16px" class="text-grey-5" /><div class="ep-slot__label">Shield</div><div class="ep-slot__item">{{ shield ? shield.name + (shield.raised ? ' (raised)' : '') : 'None' }}</div></div>
      </div>
      <div class="row items-center q-mt-sm"><span class="cc-label" style="margin:0">Invested {{ investedCount() }}/{{ INVEST_LIMIT }}</span></div>
      <div class="ep-invest q-mt-xs">
        <div v-for="i in Math.max(INVEST_LIMIT, invested.length)" :key="i" class="ep-invest__cell" :class="{ 'ep-invest__cell--on': invested[i - 1], 'ep-invest__cell--over': i > INVEST_LIMIT }" @click="invested[i - 1] && (gs.detail = invested[i - 1].uid)">
          <q-icon name="diamond" size="14px" /><span v-if="invested[i - 1]" class="ellipsis">{{ fullName(invested[i - 1]) }}</span><q-tooltip v-if="invested[i - 1]">{{ fullName(invested[i - 1]) }}</q-tooltip>
        </div>
      </div>
    </div>
    <div class="cc-card q-mb-sm"><GearSummary /></div>

    <div class="cc-label q-mt-md">Weapons, armor and shields</div>
    <div v-for="g in kit" :key="g.uid" class="cc-card q-mb-sm" :style="g.on || g.raised ? '' : 'opacity:.75'">
      <div class="row items-center no-wrap"><div class="col"><div class="text-weight-bold">{{ fullName(g) }}<span v-if="g.imported" class="text-caption text-grey-6"> · imported</span></div><div class="text-caption text-grey-5">{{ cat(g).cat }} · <BulkVal :v="bulkOf(g)" /> · {{ destName(g.in) }}</div></div>
        <EquipControls :it="g" size="26px" /><q-btn dense flat round icon="more_horiz" @click="gs.detail = g.uid"><q-tooltip>Details</q-tooltip></q-btn></div>
      <RuneRow v-if="runeKind(g)" :it="g" class="q-mt-xs" />
    </div>
    <div class="row items-center q-mt-md"><span class="cc-label col" style="margin:0">Pack</span>
      <q-btn unelevated no-caps color="primary" icon="storefront" label="Shop" @click="gs.picker = { cart: true }" class="q-mr-xs" />
      <q-btn flat no-caps icon="add" label="Add free" @click="gs.picker = { mode: 'free' }" /></div>
    <q-list dense separator class="cc-card q-mt-xs">
      <q-item v-for="g in pack" :key="g.uid" class="q-px-sm">
        <q-item-section><q-item-label :class="g.unsupported ? 'text-warning' : ''"><q-icon v-if="g.unsupported" name="extension" class="q-mr-xs" />{{ fullName(g) }}</q-item-label><q-item-label caption>{{ destName(g.in) }} · <BulkVal :v="bulkOf(g)" /></q-item-label></q-item-section>
        <q-item-section side><div class="row items-center no-wrap"><q-btn dense flat round size="sm" icon="remove" :disable="g.qty <= 1" @click="setQty(g, g.qty - 1)" /><span style="min-width:20px;text-align:center">{{ g.qty }}</span><q-btn dense flat round size="sm" icon="add" @click="setQty(g, g.qty + 1)" /></div></q-item-section>
        <q-item-section side><EquipControls :it="g" size="20px" /></q-item-section>
        <q-item-section side><q-btn dense flat round size="sm" icon="drive_file_move"><q-tooltip>Move</q-tooltip><q-menu><q-list dense><q-item v-for="d in dests.filter((x) => x.value !== g.uid)" :key="String(d.value)" v-close-popup clickable :active="(g.in ?? null) === d.value" @click="moveItem(g, d.value)"><q-item-section>{{ d.label }}</q-item-section></q-item></q-list></q-menu></q-btn></q-item-section>
        <q-item-section side><q-btn dense flat round size="sm" icon="delete" color="negative" @click="del(g)"><q-tooltip>Delete</q-tooltip></q-btn></q-item-section>
      </q-item>
    </q-list>
    <div v-if="gs.shop.length" class="ep-cart row items-center no-wrap q-pa-sm q-mt-sm">
      <q-icon name="shopping_cart" size="22px" class="q-mr-sm" />
      <div class="col"><div><b>Cart</b> · {{ gs.shop.length }} item{{ gs.shop.length > 1 ? 's' : '' }} · {{ money(cartTotal) }}</div><div class="text-caption ellipsis" :class="cartTotal > coinsCp() ? 'text-warning' : 'text-grey-4'">{{ gs.shop.map((x) => (x.qty > 1 ? x.qty + ' × ' : '') + x.name).join(', ') }}{{ cartTotal > coinsCp() ? ' · more than your ' + money(coinsCp()) : ' · leaves ' + money(coinsCp() - cartTotal) }}</div></div>
      <q-btn flat no-caps label="Empty" @click="gs.shop = []" />
      <q-btn flat no-caps label="Edit" @click="gs.picker = { cart: true }" />
      <q-btn unelevated no-caps color="primary" label="Check out" @click="checkout" />
    </div>
  </div>
</template>
