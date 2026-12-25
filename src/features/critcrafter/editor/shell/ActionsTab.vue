<script setup>
import { engine as e } from '../store/index.js'
</script>
<template>
  <div class="cc-label">From feats</div><q-list dense><q-item v-for="f in e.featList.filter((x) => x.act)" :key="f.slot.id"><q-item-section>{{ f.name }}</q-item-section><q-item-section side><q-chip dense outline>{{ f.act === 'R' ? 'Reaction' : '1 action' }}</q-chip></q-item-section></q-item></q-list>
  <div class="cc-label q-mt-sm">Basic</div><div class="text-grey-5">{{ e.basic.join(' · ') }}</div>
</template>
