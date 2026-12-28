<script setup>
// The small marks after an item's name on the Gear tab: the invest gem, the bolt of an item that holds spells (#668), and the flag
// of an item the picker promised to flag (#918).
import { computed } from 'vue'
import { state } from '../store/index.js'
import { gs, fullName, investable, toggleInvest, investment, isCaster, itemMagic, noSourceWhy, flagWhy } from './gear.js'
import { ro } from '../viewerLink/view.js'
const props = defineProps({ it: { type: Object, required: true } })
const why = computed(() => noSourceWhy(props.it))
const flag = computed(() => flagWhy(props.it))
const canEdit = computed(() => !ro.value && (state.options.attachSpells || !!itemMagic(props.it)?.choose))
const gemTip = computed(() => (props.it.invested ? `Invested (${investment.value.count}/${investment.value.max}): tap to uninvest` : `Tap to invest (${investment.value.count}/${investment.value.max} invested)`))
const boltTip = computed(() => (why.value ? `${why.value}: not on the Spells tab.${canEdit.value ? ' Click to edit its spells.' : ''}` : `Spellcasting source (${itemMagic(props.it).kind === 'wand' ? 'under Wands' : 'its own section'}). Click for the Spells tab.`))
function openSpells() { if (!why.value) state.refTabReq = 'Spells'; else if (canEdit.value) gs.attach = props.it.uid }
</script>
<template>
  <span v-if="flag" role="img" :aria-label="flag" class="q-ml-xs text-warning"><q-icon name="flag" size="15px" /><q-tooltip>{{ flag }}</q-tooltip></span>
  <button v-if="investable(it)" type="button" data-play class="ep-plain ep-gem q-ml-xs" :class="{ 'ep-gem--on': it.invested, 'ep-gem--over': it.invested && investment.count > investment.max }" :aria-pressed="!!it.invested" :aria-label="`${fullName(it)}: invested, ${investment.count} of ${investment.max} used`" @click.stop="toggleInvest(it)" @keyup.stop><q-icon name="diamond" size="15px" /><q-tooltip>{{ gemTip }}</q-tooltip></button>
  <button v-if="isCaster(it)" type="button" class="ep-plain ep-bolt q-ml-xs" :class="{ 'ep-bolt--on': !why }" :aria-label="`${fullName(it)}: ${boltTip}`" @click.stop="openSpells" @keyup.stop><q-icon name="bolt" size="16px" /><q-tooltip>{{ boltTip }}</q-tooltip></button>
</template>
