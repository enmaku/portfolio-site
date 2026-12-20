<script setup>
// PROTOTYPE (#662): the Spells tab with three structurally different takes (S1 / S2 / S3) switched in place, ?spells=S1|S2|S3.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ref } from 'vue'
import SpellsS1 from './SpellsS1.vue'
import SpellsS2 from './SpellsS2.vue'
import SpellsS3 from './SpellsS3.vue'
const route = useRoute(); const router = useRouter()
const v = computed({ get: () => (['S1', 'S2', 'S3'].includes(route.query.spells) ? route.query.spells : 'S1'), set: (x) => router.replace({ query: { ...route.query, spells: x } }) })
const edit = ref(false)
</script>
<template>
  <div>
    <div class="row items-center q-mb-sm no-wrap bg-amber-10 q-pa-xs rounded-borders"><span class="text-caption q-mr-sm">PROTOTYPE</span>
      <q-btn-toggle v-model="v" dense no-caps unelevated toggle-color="white" toggle-text-color="black" color="grey-10" text-color="white" :options="[{ label: 'S1 Accordion', value: 'S1' }, { label: 'S2 Rank ladder', value: 'S2' }, { label: 'S3 Play | Prepare', value: 'S3' }]" />
      <q-space /><q-toggle v-if="v === 'S1'" v-model="edit" dense label="Edit" /></div>
    <SpellsS1 v-if="v === 'S1'" :edit="edit" /><SpellsS2 v-else-if="v === 'S2'" /><SpellsS3 v-else />
  </div>
</template>
