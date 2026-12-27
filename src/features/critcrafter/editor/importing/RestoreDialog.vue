<script setup>
// #698: restoring a backup: adds characters, skips identical ones, asks about each clash, and lists what can't be read.
import { computed } from 'vue'
import { imp, restoreCount, canRestore, doRestore } from './imp.js'
import { fileText } from '../library/backup.js'
import { rel, subtitle } from '../library/library.js'
const r = computed(() => imp.restore)
// What the file holds, in words: its characters, or the folders a folders-only backup adds (#945).
const count = computed(() => (r.value ? fileText(r.value) : ''))
// Nothing to save when the file holds no character at all: the folders go where folders always live.
const savable = computed(() => !!r.value && r.value.rows.some((x) => x.state === 'new' || x.state === 'clash'))
const of = (s) => r.value.rows.filter((x) => x.state === s)
const PICK = [{ label: 'Keep mine', value: 'mine' }, { label: "Use backup's", value: 'theirs' }, { label: 'Keep both', value: 'both' }]
// Yours can only be replaced when it could be read.
const picks = (x) => (x.unread ? PICK.filter((o) => o.value !== 'theirs') : PICK)
const about = (x) => subtitle({ cls: x.summary.class, level: x.summary.level, ancestry: x.summary.ancestry, heritage: x.summary.heritage })
const compared = (x) => {
  if (!x.unread) return `Yours ${rel(x.mine)}, backup ${rel(x.theirs)}`
  return x.locked ? 'Yours is in the cloud. Sign in and open the backup again to compare.' : "Yours couldn't be read, so they can't be compared."
}
</script>
<template>
  <q-dialog aria-label="Restore a backup" :model-value="!!r" @update:model-value="imp.restore = null"><q-card v-if="r" class="tt-dialog-card" style="width:680px;max-width:92vw">
    <q-card-section class="row items-center"><div><div class="text-h6">Restore a backup</div><div class="text-caption text-grey-5">{{ count }}<template v-if="r.made">, made {{ rel(r.made) }}</template></div></div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="imp.restore = null" /></q-card-section>
    <q-card-section class="q-pt-none scroll" style="max-height:60vh">
      <template v-if="of('clash').length"><div class="cc-label">Different from yours</div>
        <q-list separator class="q-mb-md"><q-item v-for="x in of('clash')" :key="x.key" class="q-px-none"><q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption>{{ compared(x) }}</q-item-label><q-item-label v-if="x.why" caption class="text-warning">{{ x.why }}</q-item-label></q-item-section>
          <q-item-section side><q-btn-toggle v-model="x.pick" role="group" :aria-label="x.name" dense no-caps unelevated size="sm" padding="4px 10px" toggle-color="primary" color="grey-9" :options="picks(x)" /></q-item-section></q-item></q-list></template>
      <template v-if="of('new').length"><div class="cc-label">New</div>
        <q-list class="q-mb-md"><q-item v-for="x in of('new')" :key="x.key" tag="label" tabindex="-1" dense class="q-px-none"><q-item-section side><q-checkbox v-model="x.on" :aria-label="x.name" dense /></q-item-section><q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption>{{ about(x) }}</q-item-label><q-item-label v-if="x.why" caption class="text-warning">{{ x.why }}</q-item-label></q-item-section></q-item></q-list></template>
      <template v-if="of('bad').length"><div class="cc-label">Can't be restored</div>
        <q-list dense class="q-mb-md"><q-item v-for="x in of('bad')" :key="x.key" class="q-px-none"><q-item-section><q-item-label>{{ x.name }}</q-item-label><q-item-label caption>{{ x.why }}</q-item-label></q-item-section></q-item></q-list></template>
      <template v-if="of('same').length"><div class="cc-label">Skipped, same as yours</div><div class="text-grey-5">{{ of('same').map((x) => x.name).join(', ') }}</div></template>
    </q-card-section>
    <q-card-actions><template v-if="savable"><span class="q-ml-sm q-mr-sm">Save new ones</span><q-btn-toggle v-model="r.where" role="group" aria-label="Save new ones" dense no-caps unelevated size="sm" padding="4px 10px" toggle-color="primary" color="grey-9" :options="[{ label: 'In this browser', value: 'browser' }, { label: 'To the cloud', value: 'cloud' }]" /></template>
      <q-space /><q-btn flat no-caps label="Cancel" @click="imp.restore = null" /><q-btn unelevated no-caps color="primary" :label="restoreCount ? `Restore ${restoreCount}` : 'Restore'" :loading="r.busy" :disable="!canRestore" @click="doRestore" /></q-card-actions></q-card></q-dialog>
</template>
