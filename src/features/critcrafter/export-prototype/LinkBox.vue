<script setup>
// PROTOTYPE (#699). The viewer link itself (A's and B's dialog, C's panel): the link, Copy, Open and New link; or what a character
// without a link gets instead.
import { computed } from 'vue'
import { lib, viewerUrl } from '../library-prototype/library.js'
import { charOf, exp, copyLink, visit, moveForLink, saveForLink } from './exp.js'
const props = defineProps({ id: { type: String, required: true } })
const c = computed(() => charOf(props.id))
</script>
<template>
  <template v-if="c?.where === 'cloud' && id !== 'new'">
    <div class="q-mb-md">Anyone with this link can see “{{ c.name }}” as last saved, and make their own copy. They can't change yours.</div>
    <q-input :model-value="viewerUrl(c)" dense outlined readonly aria-label="Viewer link" @focus="(e) => e.target.select()" />
    <div class="row items-center q-mt-sm">
      <q-btn unelevated no-caps color="primary" icon="content_copy" label="Copy link" @click="copyLink(c)" />
      <q-btn flat no-caps icon="open_in_new" label="Open" class="q-ml-sm" @click="visit(c)" />
      <q-space /><q-btn flat no-caps icon="autorenew" label="New link…" @click="exp.renew = id" />
    </div>
  </template>
  <template v-else-if="id === 'new'">
    <div class="q-mb-md">Only characters saved in the cloud have a viewer link.</div>
    <q-btn unelevated no-caps color="primary" label="Save…" @click="saveForLink" />
  </template>
  <template v-else-if="c">
    <div class="q-mb-md">“{{ c.name }}” is saved in this browser. Only characters in the cloud have a viewer link.</div>
    <q-btn unelevated no-caps color="primary" icon="cloud_upload" :label="lib.signedIn ? 'Move to cloud' : 'Sign in and move to cloud'" @click="moveForLink(id)" />
  </template>
</template>
