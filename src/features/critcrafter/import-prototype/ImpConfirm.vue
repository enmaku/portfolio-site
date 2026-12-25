<script setup>
// PROTOTYPE (#698). The one question an import may ask before it opens, in every take: you already have this character, and/or the
// viewer holds pet choices for it. Otherwise nothing is asked. Also the drop target that covers the library,
// and the save dialog that opens once everything in the report is accepted.
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { imp, finish, readFile, rep, clear } from './imp.js'
import { state } from '../editor-prototype/store.js'
import { lib, rel, current, save } from '../library-prototype/library.js'
const c = computed(() => imp.confirm)
const dup = computed(() => lib.chars.find((x) => x.id === c.value?.dup))
const go = (replace) => finish(c.value.src, { replace, pets: c.value.pets })
// The last item is accepted or entered and nothing on the page is yellow: the import is finished but nothing is stored yet. A new character asks where to save (it can be
// cancelled) once; one that replaced yours already has a place, so with Autosave on it just saves there. Waits for an open dialog to close.
const finished = computed(() => imp.take === 'B' && clear.value && !rep.value.finished && !state.picking && !state.petChoice && !state.inspect)
watch(finished, (v) => { if (!v) return; rep.value.finished = true; if (!lib.dirty) return; if (lib.openId === 'new') lib.dlg = { kind: 'firstSave', imported: true }; else if (current.value?.autosave) save() })
const depth = ref(0)
const has = (e) => [...(e.dataTransfer?.types || [])].includes('Files')
const on = { dragenter: (e) => { if (has(e)) depth.value++ }, dragleave: (e) => { if (has(e)) depth.value-- }, dragover: (e) => { if (has(e)) e.preventDefault() }, drop: (e) => { if (!has(e)) return; e.preventDefault(); depth.value = 0; const f = e.dataTransfer.files[0]; if (f) readFile(f) } }
onMounted(() => { for (const [k, f] of Object.entries(on)) window.addEventListener(k, f) }); onBeforeUnmount(() => { for (const [k, f] of Object.entries(on)) window.removeEventListener(k, f) })
</script>
<template>
  <div v-if="depth > 0" class="im-cover column items-center justify-center"><q-icon name="file_upload" size="64px" /><div class="text-h5">Drop to import</div></div>
  <q-dialog :model-value="!!c" @update:model-value="imp.confirm = null"><q-card v-if="c" class="tt-dialog-card" style="width:500px">
    <q-card-section class="row items-center no-wrap"><div class="text-h6">{{ dup ? `You already have “${c.src.name}”` : `Import “${c.src.name}”` }}</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="imp.confirm = null" /></q-card-section>
    <q-card-section class="q-pt-none">
      <template v-if="dup">Yours was last edited {{ rel(dup.edited) }}. Replacing it drops every change made in CritCrafter. Its folder{{ dup.where === 'cloud' ? ', viewer link' : '' }} and table state stay.</template>
      <q-checkbox v-if="c.src.pets" v-model="c.pets" dense :class="dup ? 'q-mt-md' : ''" :label="`Copy the pet choices you made in the viewer (${c.src.pets.join(', ')})`" />
    </q-card-section>
    <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="imp.confirm = null" />
      <template v-if="dup"><q-btn flat no-caps color="negative" label="Replace mine" @click="go(dup.id)" /><q-btn unelevated no-caps color="primary" label="Import as new" @click="go(null)" /></template>
      <q-btn v-else unelevated no-caps color="primary" label="Import" @click="go(null)" /></q-card-actions></q-card></q-dialog>
</template>
<style scoped>.im-cover { position:fixed; inset:0; z-index:9000; background:rgba(0,0,0,.75); border:4px dashed var(--q-primary); pointer-events:none }</style>
