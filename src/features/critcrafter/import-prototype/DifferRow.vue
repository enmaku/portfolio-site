<script setup>
// PROTOTYPE (#698). One number that differs, in the planner section. Three ways to match Pathbuilder, ?use=1|2|3. In all of them the row
// stays until it is ticked, going back is the same control, and the change is named: a custom modifier of so much.
// 1 Switch: pick whose number counts. 2 Sum: the arithmetic, with the modifier as a line you turn on or off.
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
    <div class="row items-center no-wrap"><div class="col cursor-pointer" @click="goTo(i)">{{ i.title }}</div><TickBtn :i="i" /></div>
    <template v-if="imp.use === '1'">
      <div class="row no-wrap im-sw">
        <button type="button" class="col" :class="{ on: !i.on }" @click="matchPb(i, false)"><b>{{ i.base }}</b> CritCrafter</button>
        <button type="button" class="col" :class="{ on: i.on, 'im-wait': i.wait }" @click="matchPb(i, true)"><b>{{ i.pb }}</b> Pathbuilder</button>
      </div>
      <div class="text-caption text-grey-5 q-mt-xs">{{ i.wait ? WAIT : i.on ? `${i.base} from the rules, ${sgn(i.delta)} custom modifier` : i.why }}</div>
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
.im-sum { font-size:13px }
.im-total { border-top:1px solid rgba(142,141,139,.4); margin-top:2px; padding-top:2px }
</style>
