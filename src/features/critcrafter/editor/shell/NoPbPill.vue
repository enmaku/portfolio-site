<script setup>
// (#673, owner): the pill that marks a setting the Pathbuilder export can't carry: a red "PB" with a no symbol
// before it, explained in a tooltip. Use it next to the name of any setting, rule or option that Pathbuilder has no
// place for. `tip` overrides the tooltip when the generic one doesn't fit.
// #1028: it takes focus, which shows the tooltip as hovering does, and a screen reader hears the explanation as its name.
import { ref } from 'vue'
defineProps({ tip: { type: String, default: "Pathbuilder's data format has no support for this setting, it will not be included in any Pathbuilder-compatible exports." } })
const tipRef = ref(null)
const show = (e) => { if (e.target.matches(':focus-visible')) tipRef.value?.show() }
</script>
<template>
  <q-badge rounded color="red-8" text-color="white" class="q-ml-sm ep-nopb" tabindex="0" role="img" :aria-label="`PB: ${tip}`" @focus="show" @blur="tipRef?.hide()"><q-icon name="block" size="13px" class="q-mr-xs ep-nopb-icon" />PB<q-tooltip ref="tipRef">{{ tip }}</q-tooltip></q-badge>
</template>
<style scoped>
.ep-nopb { font-weight: 700; cursor: help; }
/* Material Icons has one weight, so a thin stroke thickens the glyph. */
.ep-nopb-icon { -webkit-text-stroke: 0.9px currentColor; }
</style>
