<script setup>
// #699: the viewer link itself: the link, Copy, Open and New link; or what a character
// without a link gets instead.
import { computed, ref, watch } from 'vue'
import { lib, viewerUrl, isDraft, newLink, characterName } from '../library/library.js'
import { charOf, exp, copyLink, visit, moveForLink, saveForLink } from './exp.js'
const props = defineProps({ id: { type: String, required: true } })
const c = computed(() => charOf(props.id))
// A cloud character saved before links were kept gets one the first time it is asked for.
const failed = ref(false)
const make = async () => { failed.value = false; failed.value = !await newLink(props.id) }
watch(() => c.value?.where === 'cloud' && !c.value.preset && !c.value.shareKey && !isDraft(props.id), (missing) => { if (missing) make() }, { immediate: true })
</script>
<template>
  <template v-if="c?.where === 'cloud' && !c.shareKey && !isDraft(id)">
    <q-btn v-if="failed" unelevated no-caps color="primary" icon="refresh" label="Try again" @click="make" />
    <q-spinner v-else size="24px" aria-label="Making the link" />
  </template>
  <template v-else-if="c?.where === 'cloud' && !isDraft(id)">
    <div class="q-mb-md">Anyone with this link can see “{{ characterName(c) }}” as last saved, and make their own copy. They can't change yours.</div>
    <q-input :model-value="viewerUrl(c)" dense outlined readonly aria-label="Viewer link" @focus="(e) => e.target.select()" />
    <div class="row items-center q-mt-sm">
      <q-btn unelevated no-caps color="primary" icon="content_copy" label="Copy link" @click="copyLink(c)" />
      <q-btn flat no-caps icon="open_in_new" label="Open" class="q-ml-sm" @click="visit(c)" />
      <q-space /><q-btn flat no-caps icon="autorenew" label="New link…" @click="exp.renew = id" />
    </div>
  </template>
  <template v-else-if="isDraft(id)">
    <div class="q-mb-md">Only characters saved in the cloud have a viewer link.</div>
    <q-btn unelevated no-caps color="primary" label="Save…" @click="saveForLink" />
  </template>
  <template v-else-if="c">
    <div class="q-mb-md">“{{ characterName(c) }}” is saved in this browser. Only characters in the cloud have a viewer link.</div>
    <q-btn unelevated no-caps color="primary" icon="cloud_upload" :label="lib.signedIn ? 'Move to cloud' : 'Sign in and move to cloud'" @click="moveForLink(id)" />
  </template>
</template>
