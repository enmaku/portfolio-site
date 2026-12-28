<script setup>
// The character's name at the top of the sheet. It is edited in the plan's first step.
import { state } from '../store/index.js'
import { charName } from './details.js'
</script>
<template>
  <div>
    <div class="text-caption text-grey-6">Character name</div>
    <div class="text-h6" :class="{ 'text-grey-6': !state.ch.details.name }">{{ charName() }}</div>
  </div>
</template>
