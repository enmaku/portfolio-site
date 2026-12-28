<script setup>
// #699: the export dialog, the viewer link dialog, and the New link question.
import { computed } from 'vue'
import { exp, charOf, exportFile, fileName, renewLink } from './exp.js'
import { characterName, displayName } from '../library/library.js'
import LossList from './LossList.vue'
import LinkBox from './LinkBox.vue'
const c = computed(() => charOf(exp.dlg?.id))
const n = computed(() => exp.pb?.losses?.length || 0)
const go = () => { exportFile(exp.dlg.id, exp.fmt); exp.dlg = null }
</script>
<template>
  <q-dialog aria-label="Export" :model-value="!!c" @update:model-value="exp.dlg = null"><q-card v-if="c" class="tt-dialog-card" style="width:520px">
    <q-card-section class="row items-center no-wrap"><div class="text-h6 ellipsis">Export “{{ characterName(c) }}”</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="exp.dlg = null" /></q-card-section>
    <q-card-section class="q-pt-none">
      <q-list bordered separator class="rounded-borders">
        <q-item tag="label" tabindex="-1"><q-item-section side top><q-radio v-model="exp.fmt" val="native" aria-label="CritCrafter file" dense /></q-item-section><q-item-section><q-item-label>CritCrafter file</q-item-label><q-item-label caption>The whole character. Import it into CritCrafter on any device.</q-item-label></q-item-section></q-item>
        <q-item tag="label" tabindex="-1"><q-item-section side top><q-radio v-model="exp.fmt" val="pb" aria-label="Pathbuilder JSON" dense /></q-item-section><q-item-section><q-item-label>Pathbuilder JSON</q-item-label><q-item-label caption>For Foundry and other tools that read Pathbuilder exports. Pathbuilder itself can't import it.</q-item-label></q-item-section>
          <q-item-section v-if="n" side class="text-warning">{{ n }} left out or simplified</q-item-section></q-item>
      </q-list>
      <q-slide-transition><div v-if="exp.fmt === 'pb'"><div class="q-pt-md scroll" style="max-height:38vh">
        <LossList v-if="exp.pb?.losses" :rows="exp.pb.losses" />
        <div v-else-if="exp.pb?.unsaved" class="text-grey-5">Save “{{ characterName(c) }}” first, then export it.</div>
        <div v-else-if="exp.pb?.failed" class="text-warning">{{ exp.pb.failed }}</div>
      </div></div></q-slide-transition>
    </q-card-section>
    <q-card-actions align="right"><span class="text-caption text-grey-5 q-ml-sm ellipsis col">{{ fileName(c, exp.fmt) }}</span><q-btn flat no-caps label="Cancel" @click="exp.dlg = null" /><q-btn unelevated no-caps color="primary" icon="file_download" label="Export" @click="go" /></q-card-actions>
  </q-card></q-dialog>

  <q-dialog aria-label="Viewer link" :model-value="!!exp.link" @update:model-value="exp.link = null"><q-card v-if="exp.link" class="tt-dialog-card" style="width:520px">
    <q-card-section class="row items-center"><div class="text-h6">Viewer link</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="exp.link = null" /></q-card-section>
    <q-card-section class="q-pt-none"><LinkBox :id="exp.link" /></q-card-section>
  </q-card></q-dialog>

  <q-dialog aria-label="Replace the viewer link" :model-value="!!exp.renew" @update:model-value="exp.renew = null"><q-card v-if="exp.renew" class="tt-dialog-card" style="width:440px">
    <q-card-section class="text-h6">Replace the viewer link?</q-card-section>
    <q-card-section class="q-pt-none">“{{ displayName(exp.renew) }}” gets a new link. The old one stops working for everyone who has it.</q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="exp.renew = null" /><q-btn unelevated no-caps color="negative" label="Replace link" @click="renewLink(exp.renew)" /></q-card-actions>
  </q-card></q-dialog>
</template>
