<script setup>
// The sheet column: header, vitals and skills, the part of the screen that is always there. Its own pane beside the
// reference panel, and the first row when that wraps under it (#1027).
import SheetHeader from './SheetHeader.vue'
import SheetVitals from './SheetVitals.vue'
import SheetSkills from './SheetSkills.vue'
</script>
<template>
  <div class="column q-gutter-sm q-pa-sm" style="width:540px">
    <div class="cc-card"><SheetHeader /></div>
    <div class="cc-card"><SheetVitals /></div>
    <div class="cc-card"><div class="cc-label">Skills</div><SheetSkills /></div>
  </div>
</template>
