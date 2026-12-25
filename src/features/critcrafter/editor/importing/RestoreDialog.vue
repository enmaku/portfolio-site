<script setup>
// #698: restoring a backup: adds characters, skips identical ones, asks about each clash.
import { computed } from 'vue'
import { imp, restoreCount, doRestore } from './imp.js'
import { rel } from '../library/library.js'
const r = computed(() => imp.restore)
const of = (s) => r.value.rows.filter((x) => x.state === s)
const PICK = [{ label: 'Keep mine', value: 'mine' }, { label: "Use backup's", value: 'theirs' }, { label: 'Keep both', value: 'both' }]
</script>
<template>
  <q-dialog aria-label="Restore a backup" :model-value="!!r" @update:model-value="imp.restore = null"><q-card v-if="r" class="tt-dialog-card" style="width:680px;max-width:92vw">
    <q-card-section class="row items-center"><div><div class="text-h6">Restore a backup</div><div class="text-caption text-grey-5">{{ r.rows.length }} characters, made {{ rel(r.made) }}</div></div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="imp.restore = null" /></q-card-section>
    <q-card-section class="q-pt-none scroll" style="max-height:60vh">
      <template v-if="of('clash').length"><div class="cc-label">Different from yours</div>
        <q-list separator class="q-mb-md"><q-item v-for="x in of('clash')" :key="x.name" class="q-px-none"><q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption>Yours {{ rel(x.mine) }}, backup {{ rel(x.theirs) }}</q-item-label></q-item-section>
          <q-item-section side><q-btn-toggle v-model="x.pick" role="group" :aria-label="x.name" dense no-caps unelevated size="sm" padding="4px 10px" toggle-color="primary" color="grey-9" :options="PICK" /></q-item-section></q-item></q-list></template>
      <div class="cc-label">New</div>
      <q-list class="q-mb-md"><q-item v-for="x in of('new')" :key="x.name" tag="label" tabindex="-1" dense class="q-px-none"><q-item-section side><q-checkbox v-model="x.on" :aria-label="x.name" dense /></q-item-section><q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption>{{ x.sub }}</q-item-label></q-item-section></q-item></q-list>
      <template v-if="of('same').length"><div class="cc-label">Skipped, same as yours</div><div class="text-grey-5">{{ of('same').map((x) => x.name).join(', ') }}</div></template>
    </q-card-section>
    <q-card-actions><span class="q-ml-sm q-mr-sm">Save new ones</span><q-btn-toggle v-model="r.where" role="group" aria-label="Save new ones" dense no-caps unelevated size="sm" padding="4px 10px" toggle-color="primary" color="grey-9" :options="[{ label: 'In this browser', value: 'browser' }, { label: 'To the cloud', value: 'cloud' }]" />
      <q-space /><q-btn flat no-caps label="Cancel" @click="imp.restore = null" /><q-btn unelevated no-caps color="primary" :label="`Restore ${restoreCount}`" :disable="!restoreCount" @click="doRestore" /></q-card-actions></q-card></q-dialog>
</template>
