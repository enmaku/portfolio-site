<script setup>
// PROTOTYPE (#668): the "..." menu on a Gear tab row, shown on hover. Default item actions: edit, show on its tab, move
// to, attach spells (turns any item into a staff or wand), invest, buy another, sell, remove.
import { ref, computed } from 'vue'
import { state, notCarried } from '../editor-prototype/store.js'
import { money } from './gearData.js'
import { gs, cat, containers, homeOf, goTo, moveItem, investable, toggleInvest, addItem, sellItem, removeItem, runeKind, isCaster, shown, setNick } from './gear.js'
const props = defineProps({ it: { type: Object, required: true } })
const open = ref(false)
const c = computed(() => cat(props.it))
const half = computed(() => Math.floor((c.value.price || 0) / 2))
// A container can't go into itself or anything it holds.
const inside = (box, it) => { for (let d = box.uid; d && d !== 'stash'; d = state.gear.find((g) => g.uid === d)?.in) if (d === it.uid) return true; return false }
const dests = computed(() => {
  const here = props.it.in ?? null
  const boxes = containers().filter((b) => !inside(b, props.it)).map((b) => ({ dest: b.uid, label: shown(b), caption: notCarried(b) ? 'Not carried' : b.worn ? 'Worn' : 'Carried', icon: 'backpack' }))
  return [{ dest: null, label: 'Carried', caption: 'Loose, on you', icon: 'person' }, ...boxes, { dest: 'stash', label: 'Not carried', caption: "Doesn't count toward Bulk", icon: 'warehouse' }].filter((d) => d.dest !== here)
})
const nickOpen = ref(false)
const nick = ref('')
function askNick() { nick.value = props.it.nick || ''; nickOpen.value = true }
function saveNick() { setNick(props.it, nick.value); nickOpen.value = false }
const runes = computed(() => !!runeKind(props.it) && !props.it.unsupported)
</script>
<template>
  <q-btn flat round dense size="sm" icon="more_horiz" class="ep-row-menu" :class="{ 'ep-row-menu--open': open }" aria-label="Item actions" @click.stop>
    <q-menu v-model="open" anchor="bottom right" self="top right">
      <q-list dense style="min-width: 220px">
        <q-item v-close-popup clickable @click="gs.detail = it.uid"><q-item-section avatar><span v-if="runes" class="ep-rune" aria-hidden="true">ᚱ</span><q-icon v-else name="tune" /></q-item-section><q-item-section>{{ runes ? 'Edit, runes and quantity' : 'Edit' }}</q-item-section></q-item>
        <q-item v-close-popup clickable @click="askNick"><q-item-section avatar><q-icon name="edit" /></q-item-section><q-item-section>{{ it.nick ? 'Change nickname' : 'Nickname' }}</q-item-section></q-item>
        <q-item v-if="homeOf(it)" v-close-popup clickable @click="goTo(it)"><q-item-section avatar><q-icon name="open_in_new" /></q-item-section><q-item-section>Show on {{ homeOf(it).tab }} tab</q-item-section></q-item>
        <q-item clickable>
          <q-item-section avatar><q-icon name="drive_file_move" /></q-item-section><q-item-section>Move to</q-item-section><q-item-section side><q-icon name="chevron_right" /></q-item-section>
          <q-menu anchor="top end" self="top start">
            <q-list dense style="min-width: 200px">
              <q-item v-for="d in dests" :key="String(d.dest)" v-close-popup clickable @click="moveItem(it, d.dest); open = false">
                <q-item-section avatar><q-icon :name="d.icon" /></q-item-section>
                <q-item-section><q-item-label>{{ d.label }}</q-item-label><q-item-label caption>{{ d.caption }}</q-item-label></q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-item>
        <q-item v-if="state.options.attachSpells && !it.unsupported" v-close-popup clickable @click="gs.attach = it.uid"><q-item-section avatar><q-icon name="bolt" /></q-item-section><q-item-section>{{ isCaster(it) ? 'Edit spells' : 'Attach spells' }}</q-item-section></q-item>
        <q-item v-if="investable(it)" v-close-popup clickable @click="toggleInvest(it)"><q-item-section avatar><q-icon name="diamond" /></q-item-section><q-item-section>{{ it.invested ? 'Uninvest' : 'Invest' }}</q-item-section></q-item>
        <q-item v-if="it.id" v-close-popup clickable @click="addItem(it.id, { buy: true, into: it.in ?? null })"><q-item-section avatar><q-icon name="add_shopping_cart" /></q-item-section><q-item-section>Buy another</q-item-section><q-item-section side>{{ money(c.price || 0) }}</q-item-section></q-item>
        <q-separator />
        <q-item v-if="it.id && half && it.qty > 1" v-close-popup clickable @click="sellItem(it, 1)"><q-item-section avatar><q-icon name="sell" /></q-item-section><q-item-section>Sell one</q-item-section><q-item-section side>{{ money(half) }}</q-item-section></q-item>
        <q-item v-if="it.id && half" v-close-popup clickable @click="sellItem(it)"><q-item-section avatar><q-icon name="sell" /></q-item-section><q-item-section>{{ it.qty > 1 ? `Sell all ${it.qty}` : 'Sell' }}</q-item-section><q-item-section side>{{ money(half * it.qty) }}</q-item-section></q-item>
        <q-item v-close-popup clickable class="text-negative" @click="removeItem(it)"><q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section><q-item-section>Remove{{ c.container ? ' (contents stay)' : '' }}</q-item-section></q-item>
      </q-list>
    </q-menu>
    <q-dialog v-model="nickOpen">
      <q-card dark style="width: 360px" @click.stop>
        <q-card-section class="row items-center no-wrap q-pb-none"><div class="text-h6 col">Nickname</div><q-btn v-close-popup flat round dense icon="close"><q-tooltip>Close</q-tooltip></q-btn></q-card-section>
        <q-card-section>
          <q-input v-model="nick" dark outlined dense autofocus :placeholder="it.name" @keyup.enter="saveNick" />
          <div class="text-caption text-grey-5 q-mt-xs">Shown everywhere in place of "{{ it.name }}". The item itself doesn't change.</div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-if="it.nick" flat no-caps color="negative" label="Clear nickname" @click="nick = ''; saveNick()" />
          <q-btn v-close-popup flat no-caps label="Cancel" />
          <q-btn flat no-caps color="primary" label="Save" @click="saveNick" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-btn>
</template>
