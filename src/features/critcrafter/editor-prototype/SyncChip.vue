<script setup>
import { ref } from 'vue'
const copied = ref(false)
function copy() { copied.value = true; setTimeout(() => (copied.value = false), 1500) }
</script>
<template>
  <span class="row" style="gap:6px">
    <span class="chip ok">Saved · synced</span>
    <span class="chip">link key 7f3a…c91</span>
    <button @click="copy">{{ copied ? 'Link copied' : 'Copy viewer link' }}</button>
  </span>
</template>
