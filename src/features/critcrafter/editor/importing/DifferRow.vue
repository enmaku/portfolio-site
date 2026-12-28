<script setup>
// #698: one number that differs, in the planner section: pick whose number counts, with the custom modifier it takes spelled out
// under it. Locked while an "Enter again" choice is missing. The row stays until it is ticked, and going back is the same control.
import { computed } from 'vue'
import { goTo, matchPb, sgn } from './imp.js'
import TickBtn from './TickBtn.vue'
const props = defineProps({ i: { type: Object, required: true } })
// A source's slots, one count a rank that differs: "2, 2, 2" in rank order.
const counts = (key) => Object.keys(props.i.slots || {}).map(Number).sort((a, b) => a - b).map((r) => props.i.slots[r][key]).join(', ')
const rules = computed(() => counts('rules'))
const pb = computed(() => counts('pb'))
import HitButton from '../a11y/HitButton.vue'
</script>
<template>
  <div class="q-px-md q-py-xs">
    <div data-row class="row items-center no-wrap ep-hitcard"><div class="col cursor-pointer" @click="goTo(i)"><HitButton>{{ i.title }}</HitButton><q-tooltip v-if="!i.wait && i.why" anchor="center right" self="center left">{{ i.why }}</q-tooltip></div><TickBtn :i="i" :style="i.wait ? 'visibility:hidden' : ''" /></div>
    <template v-if="i.slots">
      <div v-if="i.mods.length" class="row no-wrap im-sw" :class="{ locked: i.wait }">
        <button type="button" class="col" :class="{ on: !i.on }" :disabled="i.wait" :aria-pressed="!i.on" @click="matchPb(i, false)"><b>{{ rules }}</b> CritCrafter</button>
        <button type="button" class="col" :class="{ on: i.on }" :disabled="i.wait" :aria-pressed="!!i.on" @click="matchPb(i, true)"><q-icon v-if="i.wait" name="lock" size="14px" class="q-mr-xs" /><b>{{ pb }}</b> Pathbuilder</button>
      </div>
      <div class="text-caption q-mt-xs" :class="i.on ? 'text-info' : 'text-grey-5'"><template v-if="!i.mods.length">Cantrips: the rules give {{ i.cantrips.rules }}, Pathbuilder has {{ i.cantrips.pb }}.</template><template v-else-if="i.wait">Locked until the choice above is entered</template><template v-else-if="i.on">Pathbuilder's slots, from slot modifiers</template><template v-else>Pathbuilder's slots need slot modifiers</template></div>
    </template>
    <template v-else>
      <div class="row no-wrap im-sw" :class="{ locked: i.wait }">
        <button type="button" class="col" :class="{ on: !i.on }" :disabled="i.wait" :aria-pressed="!i.on" @click="matchPb(i, false)"><b>{{ i.base }}</b> CritCrafter</button>
        <button type="button" class="col" :class="{ on: i.on }" :disabled="i.wait" :aria-pressed="!!i.on" @click="matchPb(i, true)"><q-icon v-if="i.wait" name="lock" size="14px" class="q-mr-xs" /><b>{{ i.pb }}</b> Pathbuilder</button>
      </div>
      <div class="text-caption q-mt-xs" :class="i.on ? 'text-info' : 'text-grey-5'">{{ i.wait ? 'Locked until the choice above is entered' : i.on ? `${i.base} from the rules, ${sgn(i.delta)} custom modifier` : `Pathbuilder's ${i.pb} needs a ${sgn(i.delta)} custom modifier` }}</div>
    </template>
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
</style>
