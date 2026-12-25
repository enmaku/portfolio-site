<script setup>
// #727: the keyboard's way into a card or row that has other controls inside it. The card keeps its @click for the mouse; this
// real button holds its title and has no handler of its own, because its click bubbles to the card. keyup stops here, or a q-item
// around it would answer Enter a second time.
</script>
<template>
  <button type="button" class="ep-plain ep-hit" @keyup.enter.stop @keyup.space.stop><slot /></button>
</template>
