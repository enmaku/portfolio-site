<script setup>
// PROTOTYPE (#673). Small tags after a rune's name in the pickers: rarity (uncommon, rare), usage (thrown only, melee
// only ...) and "on it now". A tag is struck through when it is a reason the rune would be refused (owner: every reason a
// rune shown by a toggle is refused is struck where it shows: name, tags, price, level).
defineProps({ r: { type: Object, required: true } })
const S = 'text-decoration:line-through'
</script>
<template>
  <span v-if="r.rarity && r.rarity !== 'common'" class="rn-tag" :style="r.struck.rarity ? S : ''">{{ r.rarity }}</span>
  <span v-if="r.usage" class="rn-tag" :style="r.struck.usage ? S : ''">{{ r.usage }} only</span>
  <span v-if="r.current" class="rn-tag rn-tag--now">on it now</span>
</template>
<style scoped>
.rn-tag { display: inline-block; margin-left: 6px; padding: 0 5px; border-radius: 4px; border: 1px solid rgba(255,255,255,.25); font-size: 11px; line-height: 16px; vertical-align: 1px; }
.rn-tag--now { border-color: rgba(149,117,205,.7); }
</style>
