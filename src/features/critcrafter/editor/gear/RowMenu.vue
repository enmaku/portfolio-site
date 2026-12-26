<script setup>
// (#668): the "..." menu on a Gear tab row, shown on hover. Default item actions: edit, show on its tab, move
// to, attach spells (turns any item into a staff or wand), invest, buy another, sell, remove.
import { ref, computed } from 'vue'
import { state, notCarried } from '../store/index.js'
import { money } from './gearData.js'
import { gs, cat, containers, homeOf, goTo, moveItem, investable, toggleInvest, addItem, sellItem, removeItem, isCaster, itemMagic, shown, sellPrice, priceOf, coinsCp, inUse, canUse } from './gear.js'
import { takesRunes } from '../runes/runeRules.js'
const props = defineProps({ it: { type: Object, required: true } })
const open = ref(false)
const c = computed(() => cat(props.it))
const one = computed(() => sellPrice(props.it, 1))
const all = computed(() => sellPrice(props.it))
// A container can't go into itself or anything it holds.
const inside = (box, it) => { for (let d = box.uid; d && d !== 'stash'; d = state.gear.find((g) => g.uid === d)?.in) if (d === it.uid) return true; return false }
const dests = computed(() => {
  const it = props.it
  const here = it.in ?? (inUse(it) ? 'in-use' : null)
  // Body armor is only taken off by wearing another, so a suit that is on can't just be carried.
  const worn = it.kind === 'armor' && it.on
  const boxes = containers().filter((b) => !inside(b, props.it)).map((b) => ({ dest: b.uid, label: shown(b), caption: notCarried(b) ? 'Not carried' : b.worn ? 'Worn' : 'Carried', icon: 'backpack' }))
  return [...(canUse(it) ? [{ dest: 'in-use', label: 'Worn and held', caption: 'In hand or on you', icon: 'pan_tool' }] : []), ...(worn ? [] : [{ dest: null, label: 'Carried', caption: 'Loose, on you', icon: 'person' }]), ...boxes, { dest: 'stash', label: 'Not carried', caption: "Doesn't count toward Bulk", icon: 'warehouse' }].filter((d) => d.dest !== here)
})
const runes = computed(() => takesRunes(props.it)) // #673: shields too (reinforcing)
import { vRoving } from '../a11y/roving.js'
</script>
<template>
  <q-btn data-edit flat round dense size="sm" icon="more_horiz" class="ep-row-menu" :class="{ 'ep-row-menu--open': open }" :aria-label="`${shown(it)}: item actions`" @click.stop>
    <q-menu v-model="open" anchor="bottom right" self="top right">
      <q-list v-roving role="none" dense style="min-width: 220px">
        <q-item v-close-popup role="menuitem" clickable @click="gs.detail = it.uid"><q-item-section avatar><q-icon name="tune" /></q-item-section><q-item-section>Edit</q-item-section></q-item>
        <q-item v-if="runes" v-close-popup role="menuitem" clickable @click="gs.runes = it.uid"><q-item-section avatar><span class="ep-rune" aria-hidden="true">ᚱ</span></q-item-section><q-item-section>Runes</q-item-section></q-item>
        <q-item v-if="homeOf(it)" v-close-popup role="menuitem" clickable @click="goTo(it)"><q-item-section avatar><q-icon name="open_in_new" /></q-item-section><q-item-section>Show on {{ homeOf(it).tab }} tab</q-item-section></q-item>
        <q-item clickable role="menuitem" aria-haspopup="menu">
          <q-item-section avatar><q-icon name="drive_file_move" /></q-item-section><q-item-section>Move to</q-item-section><q-item-section side><q-icon name="chevron_right" /></q-item-section>
          <q-menu anchor="top end" self="top start">
            <q-list v-roving role="none" dense style="min-width: 200px">
              <q-item v-for="d in dests" :key="String(d.dest)" v-close-popup role="menuitem" clickable @click="moveItem(it, d.dest); open = false">
                <q-item-section avatar><q-icon :name="d.icon" /></q-item-section>
                <q-item-section><q-item-label>{{ d.label }}</q-item-label><q-item-label caption>{{ d.caption }}</q-item-label></q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-item>
        <q-item v-if="(state.options.attachSpells || itemMagic(it)?.choose) && !it.unsupported" v-close-popup role="menuitem" clickable @click="gs.attach = it.uid"><q-item-section avatar><q-icon name="bolt" /></q-item-section><q-item-section>{{ isCaster(it) ? 'Edit spells' : itemMagic(it)?.choose ? 'Choose spell' : 'Attach spells' }}</q-item-section></q-item>
        <q-item v-if="investable(it)" v-close-popup role="menuitem" clickable @click="toggleInvest(it)"><q-item-section avatar><q-icon name="diamond" /></q-item-section><q-item-section>{{ it.invested ? 'Uninvest' : 'Invest' }}</q-item-section></q-item>
        <q-item v-if="it.id" v-close-popup role="menuitem" clickable :disable="priceOf(it.id) > coinsCp()" @click="addItem(it.id, { buy: true, into: it.in ?? null })"><q-item-section avatar><q-icon name="add_shopping_cart" /></q-item-section><q-item-section>Buy another</q-item-section><q-item-section side>{{ money(priceOf(it.id)) }}</q-item-section></q-item>
        <q-separator />
        <q-item v-if="it.id && one && it.qty > 1" v-close-popup role="menuitem" clickable @click="sellItem(it, 1)"><q-item-section avatar><q-icon name="sell" /></q-item-section><q-item-section>Sell one</q-item-section><q-item-section side>{{ money(one) }}</q-item-section></q-item>
        <q-item v-if="it.id && all" v-close-popup role="menuitem" clickable @click="sellItem(it)"><q-item-section avatar><q-icon name="sell" /></q-item-section><q-item-section>{{ it.qty > 1 ? `Sell all ${it.qty}` : 'Sell' }}</q-item-section><q-item-section side>{{ money(all) }}</q-item-section></q-item>
        <q-item v-close-popup role="menuitem" clickable class="text-negative" @click="removeItem(it)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section>Remove{{ c.container ? ' (contents stay)' : '' }}</q-item-section></q-item>
      </q-list>
    </q-menu>
  </q-btn>
</template>
