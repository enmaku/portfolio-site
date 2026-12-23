<script setup>
// PROTOTYPE (#668): a Bulk value as a decimal, with the full wording on hover.
import { bulkText, bulkTip } from './gearData.js'
defineProps({ v: { type: Number, required: true } })
</script>
<template>
  <span class="cursor-help">{{ bulkText(v) }}<q-tooltip max-width="280px">{{ bulkTip(v) }}</q-tooltip></span>
</template>
