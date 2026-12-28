<script setup>
// #697: pick browser characters to move to the cloud. Only ever opened by the user: no prompt at sign-in (#694).
import { ref, computed } from 'vue'
import { browserChars, cloudChars, moveMany, CAP } from './account.js'
import { subtitle, characterName } from '../library/library.js'
const props = defineProps({ height: { type: String, default: '320px' } })
const sel = ref([])
const room = computed(() => CAP - cloudChars.value.length)
const picked = computed(() => sel.value.filter((id) => browserChars.value.some((c) => c.id === id)))
const all = computed({ get: () => (picked.value.length === browserChars.value.length ? true : picked.value.length ? null : false), set: (v) => { sel.value = v ? browserChars.value.map((c) => c.id) : [] } })
function go() { const ids = picked.value; sel.value = []; moveMany(ids) }
</script>
<template>
  <div v-if="!browserChars.length" class="text-grey-5">No characters are saved in this browser.</div>
  <div v-else>
    <q-checkbox v-model="all" dense :label="`All ${browserChars.length} in this browser`" class="q-mb-xs" />
    <q-list dense bordered separator class="rounded-borders scroll" :style="{ maxHeight: props.height }">
      <q-item v-for="c in browserChars" :key="c.id" tag="label" tabindex="-1"><q-item-section side><q-checkbox v-model="sel" dense :val="c.id" :aria-label="characterName(c)" /></q-item-section><q-item-section><q-item-label>{{ characterName(c) }}</q-item-label><q-item-label caption>{{ subtitle(c) }}</q-item-label></q-item-section></q-item>
    </q-list>
    <div class="row items-center q-mt-sm no-wrap"><div class="col text-caption" :class="picked.length > room ? 'text-negative' : 'text-grey-5'">{{ picked.length > room ? `Only ${room} more fit in the cloud` : `${cloudChars.length} of ${CAP} in the cloud` }}</div>
      <q-btn unelevated no-caps color="primary" icon="cloud_upload" :label="picked.length ? `Move ${picked.length} to cloud` : 'Move to cloud'" :disable="!picked.length || picked.length > room" @click="go" /></div>
  </div>
</template>
