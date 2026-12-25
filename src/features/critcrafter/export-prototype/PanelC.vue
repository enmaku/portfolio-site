<script setup>
// PROTOTYPE (#699) take C: one panel on the right for everything that leaves CritCrafter. A character's link and files, or a backup.
import { computed } from 'vue'
import { lib, locked, subtitle, whereIcon } from '../library-prototype/library.js'
import { exp, charOf, exportFile, losses, canBackUp, lockedCount, allPicked, pickAll, backUp, backupName } from './exp.js'
import LossList from './LossList.vue'
import LinkBox from './LinkBox.vue'
const id = computed(() => exp.panel?.id)
const c = computed(() => charOf(id.value))
const n = computed(() => exp.picked.length)
const close = () => { exp.panel = null }
const doBackup = () => { backUp(exp.picked); close() }
</script>
<template>
  <q-dialog :model-value="!!exp.panel" position="right" full-height @update:model-value="close">
    <q-card v-if="exp.panel" dark class="column no-wrap" style="width:460px;max-width:92vw;height:100%">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <div class="col" style="min-width:0"><div class="text-h6 ellipsis">{{ c ? c.name || 'New character' : 'Back up characters' }}</div><div v-if="c" class="text-caption text-grey-5">{{ subtitle(c) }}</div></div>
        <q-btn flat round dense icon="close" aria-label="Close" @click="close" />
      </q-card-section>
      <q-separator dark />
      <template v-if="c">
        <q-scroll-area class="col">
          <q-card-section><div class="cc-label q-mb-sm">Viewer link</div><LinkBox :id="id" /></q-card-section>
          <template v-if="id !== 'new'">
            <q-separator dark />
            <q-card-section><div class="cc-label q-mb-sm">CritCrafter file</div>
              <div class="q-mb-md">The whole character. Import it into CritCrafter on any device.</div>
              <q-btn outline no-caps icon="file_download" label="Download" @click="exportFile(id, 'native')" /></q-card-section>
            <q-separator dark />
            <q-card-section><div class="cc-label q-mb-sm">Pathbuilder JSON</div>
              <div class="q-mb-md">For Foundry and other tools that read Pathbuilder exports. Pathbuilder itself can't import it.</div>
              <div class="q-mb-md" :class="{ 'q-pl-md xc-loss': losses(c).length }"><LossList :c="c" /></div>
              <q-btn outline no-caps icon="file_download" label="Download" @click="exportFile(id, 'pb')" /></q-card-section>
          </template>
        </q-scroll-area>
      </template>
      <template v-else>
        <q-item tag="label" dense class="q-mt-sm"><q-item-section side><q-checkbox :model-value="allPicked ? true : n ? null : false" dense @update:model-value="pickAll(!allPicked)" /></q-item-section><q-item-section>All characters</q-item-section><q-item-section side>{{ n }} of {{ canBackUp.length }}</q-item-section></q-item>
        <q-separator dark class="q-mt-sm" />
        <q-scroll-area class="col"><q-list>
          <q-item v-for="x in lib.chars" :key="x.id" :tag="locked(x) ? 'div' : 'label'" dense :disable="locked(x)"><q-item-section side><q-checkbox v-model="exp.picked" :val="x.id" dense :disable="locked(x)" /></q-item-section><q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption>{{ subtitle(x) }}</q-item-label></q-item-section><q-item-section side><q-icon :name="whereIcon(x.where)" size="18px" /></q-item-section></q-item>
        </q-list></q-scroll-area>
        <q-separator dark />
        <q-card-section>
          <div v-if="lockedCount" class="text-warning q-mb-sm">{{ lockedCount }} cloud character{{ lockedCount === 1 ? '' : 's' }} can't be backed up while you're signed out.</div>
          <div class="text-caption text-grey-5 q-mb-md">One file, {{ backupName() }}, with folders. HP, conditions and other table state aren't in it.</div>
          <q-btn unelevated no-caps color="primary" icon="file_download" :label="`Back up ${n}`" :disable="!n" class="full-width" @click="doBackup" />
        </q-card-section>
      </template>
    </q-card>
  </q-dialog>
</template>
<style scoped>.xc-loss { border-left:3px solid var(--q-warning) }</style>
