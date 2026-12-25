<script setup>
// PROTOTYPE (#699). A's export dialog, the viewer link dialog (A and B), B's left-out list, and the New link question (all takes).
import { computed } from 'vue'
import { exp, charOf, losses, exportFile, fileName, renewLink } from './exp.js'
import LossList from './LossList.vue'
import LinkBox from './LinkBox.vue'
const c = computed(() => charOf(exp.dlg?.id))
const n = computed(() => losses(c.value).length)
const go = () => { exportFile(exp.dlg.id, exp.fmt); exp.dlg = null }
</script>
<template>
  <q-dialog :model-value="!!c" @update:model-value="exp.dlg = null"><q-card v-if="c" class="tt-dialog-card" style="width:520px">
    <q-card-section class="row items-center no-wrap"><div class="text-h6 ellipsis">Export “{{ c.name }}”</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="exp.dlg = null" /></q-card-section>
    <q-card-section class="q-pt-none">
      <q-list bordered separator class="rounded-borders">
        <q-item tag="label"><q-item-section side top><q-radio v-model="exp.fmt" val="native" dense /></q-item-section><q-item-section><q-item-label>CritCrafter file</q-item-label><q-item-label caption>The whole character. Import it into CritCrafter on any device.</q-item-label></q-item-section></q-item>
        <q-item tag="label"><q-item-section side top><q-radio v-model="exp.fmt" val="pb" dense /></q-item-section><q-item-section><q-item-label>Pathbuilder JSON</q-item-label><q-item-label caption>For Foundry and other tools that read Pathbuilder exports. Pathbuilder itself can't import it.</q-item-label></q-item-section>
          <q-item-section v-if="n" side class="text-warning">{{ n }} left out or simplified</q-item-section></q-item>
      </q-list>
      <q-slide-transition><div v-if="exp.fmt === 'pb'"><div class="q-pt-md scroll" style="max-height:38vh"><LossList :c="c" /></div></div></q-slide-transition>
    </q-card-section>
    <q-card-actions align="right"><span class="text-caption text-grey-5 q-ml-sm ellipsis col">{{ fileName(c, exp.fmt) }}</span><q-btn flat no-caps label="Cancel" @click="exp.dlg = null" /><q-btn unelevated no-caps color="primary" icon="file_download" label="Export" @click="go" /></q-card-actions>
  </q-card></q-dialog>

  <q-dialog :model-value="!!exp.link" @update:model-value="exp.link = null"><q-card v-if="exp.link" class="tt-dialog-card" style="width:520px">
    <q-card-section class="row items-center"><div class="text-h6">Viewer link</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="exp.link = null" /></q-card-section>
    <q-card-section class="q-pt-none"><LinkBox :id="exp.link" /></q-card-section>
  </q-card></q-dialog>

  <q-dialog :model-value="!!exp.lost" @update:model-value="exp.lost = null"><q-card v-if="exp.lost" class="tt-dialog-card" style="width:480px">
    <q-card-section class="row items-center no-wrap"><div class="text-h6">Not the same in the Pathbuilder file</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="exp.lost = null" /></q-card-section>
    <q-card-section class="q-pt-none scroll" style="max-height:60vh"><LossList :c="charOf(exp.lost)" /></q-card-section>
  </q-card></q-dialog>

  <q-dialog :model-value="!!exp.renew" @update:model-value="exp.renew = null"><q-card v-if="exp.renew" class="tt-dialog-card" style="width:440px">
    <q-card-section class="text-h6">Replace the viewer link?</q-card-section>
    <q-card-section class="q-pt-none">“{{ charOf(exp.renew)?.name }}” gets a new link. The old one stops working for everyone who has it.</q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="exp.renew = null" /><q-btn unelevated no-caps color="negative" label="Replace link" @click="renewLink(exp.renew)" /></q-card-actions>
  </q-card></q-dialog>
</template>
