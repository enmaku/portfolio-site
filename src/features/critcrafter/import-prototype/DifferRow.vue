<script setup>
// PROTOTYPE (#698). One number that differs, in the planner section. Decided: the switch (1); the other two stay viewable with ?use=2|3. In all of them the row
// stays until it is ticked, going back is the same control, and the change is named: a custom modifier of so much.
// 1 Switch: pick whose number counts, with the custom modifier it takes spelled out under it. Locked while an "Enter again" choice is missing. 2 Sum: the arithmetic, with the modifier as a line you turn on or off.
// 3 Detail dialog: the row only reports; the stat's own detail dialog adds and removes the modifier.
import { imp, goTo, matchPb, sgn } from './imp.js'
import TickBtn from './TickBtn.vue'
defineProps({ i: { type: Object, required: true } })
const WAIT = 'Enter the missing choices above first'
</script>
<template>
  <q-item v-if="imp.use === '3'" clickable @click="goTo(i)">
    <q-item-section><q-item-label lines="1">{{ i.title }}</q-item-label><q-item-label caption>{{ i.on ? `${i.cc}, with a ${sgn(i.delta)} custom modifier` : `${i.cc} here, ${i.pb} in Pathbuilder` }}</q-item-label></q-item-section>
    <q-item-section side><TickBtn :i="i" /></q-item-section>
  </q-item>
  <div v-else class="q-px-md q-py-xs">
    <div class="row items-center no-wrap"><div class="col cursor-pointer" @click="goTo(i)">{{ i.title }}<q-tooltip v-if="!i.wait" anchor="center right" self="center left">{{ i.why }}</q-tooltip></div><TickBtn :i="i" :style="i.wait ? 'visibility:hidden' : ''" /></div>
    <template v-if="imp.use === '1'">
      <div class="row no-wrap im-sw" :class="{ locked: i.wait }">
        <button type="button" class="col" :class="{ on: !i.on }" :disabled="i.wait" @click="matchPb(i, false)"><b>{{ i.base }}</b> CritCrafter</button>
        <button type="button" class="col" :class="{ on: i.on }" :disabled="i.wait" @click="matchPb(i, true)"><q-icon v-if="i.wait" name="lock" size="14px" class="q-mr-xs" /><b>{{ i.pb }}</b> Pathbuilder</button>
      </div>
      <div class="text-caption q-mt-xs" :class="i.on ? 'text-info' : 'text-grey-5'">{{ i.wait ? 'Locked until the choice above is entered' : i.on ? `${i.base} from the rules, ${sgn(i.delta)} custom modifier` : `Pathbuilder's ${i.pb} needs a ${sgn(i.delta)} custom modifier` }}</div>
    </template>
    <div v-else class="im-sum">
      <div class="row no-wrap"><span class="ep-num">{{ i.base }}</span><span class="q-ml-sm col">From the rules</span></div>
      <label class="row no-wrap items-center" :class="[i.on ? 'text-info' : 'text-grey-5', i.wait ? '' : 'cursor-pointer']"><span class="ep-num">{{ i.wait ? '?' : sgn(i.delta) }}</span><span class="q-ml-sm col">Custom modifier, to match Pathbuilder</span><q-toggle :model-value="i.on" dense size="sm" color="info" :disable="i.wait" @update:model-value="(v) => matchPb(i, v)" /></label>
      <div class="row no-wrap text-weight-bold im-total"><span class="ep-num">{{ i.cc }}</span><span class="q-ml-sm col">Total</span></div>
      <div v-if="i.wait" class="text-caption text-grey-5">{{ WAIT }}</div>
    </div>
  </div>
</template>
<style scoped>
.im-sw { border:1px solid rgba(255,255,255,.3); border-radius:6px; overflow:hidden }
.im-sw button { background:none; border:0; color:#bbb; font:inherit; font-size:12px; padding:5px 4px; cursor:pointer; white-space:nowrap }
.im-sw button b { font-size:14px }
.im-sw button.on { background:var(--q-primary); color:#fff }
.im-sw.locked { border-style:dashed; opacity:.55 }
.im-sw.locked button { cursor:not-allowed }
.im-sw.locked button.on { background:rgba(255,255,255,.12); color:#bbb }
.im-sum { font-size:13px }
.im-total { border-top:1px solid rgba(142,141,139,.4); margin-top:2px; padding-top:2px }
</style>
