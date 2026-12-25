<script setup>
// PROTOTYPE (#709). A link that leads to no character this page can show. Same in every take.
import { computed } from 'vue'
import { nav } from '../library-prototype/library.js'
import { view } from './view.js'
const P = {
  gone: { icon: 'link_off', title: "This link doesn't work", text: 'The character was deleted, is no longer shared, or has a new link. Ask whoever sent it for the current one.' },
  newer: { icon: 'update', title: 'Reload to see this character', text: 'It was saved with a newer version of CritCrafter than the one open in this tab.', act: 'Reload', go: () => nav.notify('Prototype: the page would reload', 'info') },
  offline: { icon: 'cloud_off', title: "Couldn't load this character", text: 'Check your connection, then try again.', act: 'Try again', go: () => nav.notify('Prototype: it would try again', 'info') },
}
const p = computed(() => P[view.link])
</script>
<template>
  <div v-if="p" class="absolute-full column items-center justify-center text-center q-pa-lg">
    <q-icon :name="p.icon" size="56px" color="grey-6" /><div class="text-h5 q-mt-md">{{ p.title }}</div><div class="text-grey-5 q-mt-sm" style="max-width:420px">{{ p.text }}</div>
    <div class="row q-gutter-sm q-mt-md"><q-btn v-if="p.act" unelevated no-caps color="primary" :label="p.act" @click="p.go" /><q-btn :flat="!!p.act" :unelevated="!p.act" :color="p.act ? undefined : 'primary'" no-caps label="Go to my Library" @click="nav.home()" /></div>
  </div>
</template>
