<script setup>
// PROTOTYPE (#668): a Bulk value as "1.1 bulk" (or "3 bulk (4 max)" for a container), with the full wording on hover.
import { bulkText, bulkTip } from './gearData.js'
defineProps({ v: { type: Number, required: true }, max: { type: Number, default: null }, bare: Boolean })
</script>
<template>
  <span class="cursor-help">{{ bulkText(v) }}<template v-if="!bare"> bulk</template><template v-if="max !== null"> ({{ bulkText(max) }} max)</template><q-tooltip max-width="280px">{{ bulkTip(v) }}<template v-if="max !== null"> It holds up to {{ bulkText(max) }} Bulk.</template></q-tooltip></span>
</template>
