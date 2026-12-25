<script setup>
// PROTOTYPE (#695). The library's dialogs, shared by every take: first save (where does it go), unsaved changes on leaving,
// the Overwrite / Save as copy / Cancel conflict (#694 item 7), delete (final), move to folder, viewer link, sign-in stand-in.
import { ref, computed, watch } from 'vue'
import { useQuasar } from 'quasar'
import { lib, nav, current, folders, firstSave, save, saveAsCopy, del, setFolder, move, viewerUrl, folderTaken, createFolder, renameFolder, deleteFolder, unfinished, importing } from './library.js'
import { charName } from '../choices-prototype/choices.js'
const $q = useQuasar()
const kind = computed(() => lib.dlg?.kind)
const target = computed(() => (lib.dlg?.id === 'new' ? lib.draft : lib.chars.find((c) => c.id === lib.dlg?.id)) || current.value)
const close = () => { lib.dlg = null }
const name = ref(''); const newFolder = ref('')
watch(kind, (k) => { if (k === 'firstSave') name.value = charName() === 'Unnamed character' ? '' : charName(); newFolder.value = k === 'folderName' ? (lib.dlg.old || '') : '' })
const folderErr = computed(() => (folderTaken(newFolder.value.trim(), lib.dlg?.old) ? 'There is already a folder with this name' : ''))
const folderCount = computed(() => lib.chars.filter((c) => c.folder === lib.dlg?.name).length)
function submitFolder() { if (!newFolder.value.trim() || folderErr.value) return; if (lib.dlg.old) renameFolder(lib.dlg.old, newFolder.value); else createFolder(newFolder.value) }
function leave(saveFirst) {
  const then = lib.dlg.then
  if (saveFirst && lib.openId === 'new') { lib.dlg = { kind: 'firstSave' }; return }
  if (saveFirst) save()
  else if (importing.value && lib.openId !== 'new') current.value.rep = null // the replacing import is dropped; the stored character is untouched
  lib.dlg = null; lib.dirty = false; then()
}
// #697: signing in first (when needed) and then showing the link.
function moveThenShare(id) { lib.dlg = null; const go = () => { move(id, 'cloud'); lib.dlg = { kind: 'share', id } }; if (nav.cloudGate(go, 'Sign in to share a viewer link.')) go() }
function copyLink() { $q.notify({ message: 'Viewer link copied (prototype)', timeout: 1200 }) }
</script>
<template>
  <!-- First save -->
  <q-dialog :model-value="kind === 'firstSave'" @update:model-value="close">
    <q-card class="tt-dialog-card" style="width:480px">
      <q-card-section class="row items-center"><div class="text-h6">Save character</div><q-space /><q-btn flat round dense icon="close" @click="close" /></q-card-section>
      <q-card-section class="q-pt-none">
        <div v-if="lib.dlg?.imported" class="q-mb-md">The import is done, but this character isn't saved yet.</div>
        <q-input v-model="name" dense outlined autofocus label="Name" placeholder="Unnamed character" class="q-mb-md" />
        <div class="cc-label q-mb-xs">Where should it be saved?</div>
        <q-list bordered separator class="rounded-borders">
          <q-item clickable @click="firstSave('browser', name)">
            <q-item-section avatar><q-icon name="computer" /></q-item-section>
            <q-item-section><q-item-label>Save in this browser</q-item-label><q-item-label caption>Only on this device. Clearing this browser's site data deletes it.</q-item-label></q-item-section>
          </q-item>
          <q-item clickable @click="firstSave('cloud', name)">
            <q-item-section avatar><q-icon name="cloud" /></q-item-section>
            <q-item-section><q-item-label>Save to cloud</q-item-label><q-item-label caption>{{ lib.signedIn ? 'On every device you sign in on, with a viewer link to share.' : 'Sign in to save to the cloud.' }}</q-item-label></q-item-section>
          </q-item>
        </q-list>
      </q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="close" /></q-card-actions>
    </q-card>
  </q-dialog>

  <!-- Unsaved changes when closing, switching or starting a new character -->
  <q-dialog :model-value="kind === 'unsaved'" persistent>
    <q-card class="tt-dialog-card" style="width:440px">
      <q-card-section class="text-h6">{{ unfinished ? `Discard the import of “${charName()}”?` : `Save changes to “${charName()}”?` }}</q-card-section>
      <q-card-section v-if="unfinished" class="q-pt-none">It isn't finished, so it can't be saved yet. If you leave now, the import is lost{{ lib.openId === 'new' ? '' : ' and your saved character stays as it was' }}.</q-card-section>
      <q-card-section v-else class="q-pt-none">{{ lib.openId === 'new' ? 'This character has never been saved.' : importing ? 'The import has not been saved yet.' : 'Autosave is off and there are changes since the last save.' }} If you don't save, they are lost.</q-card-section>
      <q-card-actions align="right">
        <q-btn flat no-caps label="Cancel" @click="close" />
        <q-btn flat no-caps color="negative" :label="unfinished ? 'Discard import' : 'Don\'t save'" @click="leave(false)" />
        <q-btn v-if="!unfinished" unelevated no-caps color="primary" label="Save" @click="leave(true)" />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <!-- The stored copy changed since this one was opened (another tab, or another device for cloud characters) -->
  <q-dialog :model-value="kind === 'conflict'" persistent>
    <q-card class="tt-dialog-card" style="width:480px">
      <q-card-section class="text-h6">“{{ charName() }}” changed somewhere else</q-card-section>
      <q-card-section class="q-pt-none">The saved copy {{ current?.where === 'cloud' ? 'in the cloud was changed on another device or tab' : 'in this browser was changed in another tab' }} after you opened it here. Saving now replaces those changes.</q-card-section>
      <q-card-actions align="right">
        <q-btn flat no-caps label="Cancel" @click="close" />
        <q-btn flat no-caps label="Save as copy" @click="saveAsCopy()" />
        <q-btn unelevated no-caps color="negative" label="Overwrite" @click="close(); save({ force: true })" />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <!-- Delete: confirm, then gone -->
  <q-dialog :model-value="kind === 'del'" @update:model-value="close">
    <q-card v-if="target" class="tt-dialog-card" style="width:440px">
      <q-card-section class="text-h6">Delete “{{ target.name || 'Unnamed character' }}”?</q-card-section>
      <q-card-section class="q-pt-none">
        It is deleted for good<template v-if="target.where === 'cloud'">, on every device. Its viewer link stops working and its table state (HP, conditions, slots) goes too</template><template v-else> from this browser, with its table state</template>.
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat no-caps label="Cancel" @click="close" />
        <q-btn unelevated no-caps color="negative" icon="delete" label="Delete" @click="del(lib.dlg.id || lib.openId)" />
      </q-card-actions>
    </q-card>
  </q-dialog>

  <!-- Move to folder -->
  <q-dialog :model-value="kind === 'folder'" @update:model-value="close">
    <q-card v-if="target" class="tt-dialog-card" style="width:400px">
      <q-card-section class="row items-center"><div class="text-h6">Move to folder</div><q-space /><q-btn flat round dense icon="close" @click="close" /></q-card-section>
      <q-list dense>
        <q-item clickable :active="!target.folder" @click="setFolder(lib.dlg.id, '')"><q-item-section avatar><q-icon name="inventory_2" /></q-item-section><q-item-section>No folder</q-item-section></q-item>
        <q-item v-for="f in folders" :key="f" clickable :active="target.folder === f" @click="setFolder(lib.dlg.id, f)"><q-item-section avatar><q-icon name="folder" /></q-item-section><q-item-section>{{ f }}</q-item-section></q-item>
      </q-list>
      <q-card-section class="row no-wrap q-gutter-sm items-center">
        <q-input v-model="newFolder" dense outlined class="col" label="New folder" @keyup.enter="newFolder && setFolder(lib.dlg.id, newFolder)" />
        <q-btn unelevated no-caps color="primary" icon="create_new_folder" label="Create" :disable="!newFolder" @click="setFolder(lib.dlg.id, newFolder)" />
      </q-card-section>
    </q-card>
  </q-dialog>

  <!-- New folder / rename folder -->
  <q-dialog :model-value="kind === 'folderName'" @update:model-value="close">
    <q-card class="tt-dialog-card" style="width:400px">
      <q-card-section class="row items-center"><div class="text-h6">{{ lib.dlg?.old ? 'Rename folder' : 'New folder' }}</div><q-space /><q-btn flat round dense icon="close" @click="close" /></q-card-section>
      <q-card-section class="q-pt-none"><q-input v-model="newFolder" dense outlined autofocus label="Folder name" :error="!!folderErr" :error-message="folderErr" @keyup.enter="submitFolder" /></q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="close" /><q-btn unelevated no-caps color="primary" :label="lib.dlg?.old ? 'Rename' : 'Create'" :disable="!newFolder.trim() || !!folderErr || newFolder.trim() === lib.dlg?.old" @click="submitFolder" /></q-card-actions>
    </q-card>
  </q-dialog>

  <!-- Delete folder: its characters move to No folder -->
  <q-dialog :model-value="kind === 'folderDel'" @update:model-value="close">
    <q-card class="tt-dialog-card" style="width:420px">
      <q-card-section class="text-h6">Delete the folder “{{ lib.dlg?.name }}”?</q-card-section>
      <q-card-section class="q-pt-none">{{ folderCount ? `Its ${folderCount} character${folderCount === 1 ? '' : 's'} move${folderCount === 1 ? 's' : ''} to No folder. No character is deleted.` : 'It is empty.' }}</q-card-section>
      <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="close" /><q-btn unelevated no-caps color="negative" icon="delete" label="Delete folder" @click="deleteFolder(lib.dlg.name)" /></q-card-actions>
    </q-card>
  </q-dialog>

  <!-- Viewer link: cloud characters only -->
  <q-dialog :model-value="kind === 'share'" @update:model-value="close">
    <q-card v-if="target" class="tt-dialog-card" style="width:500px">
      <q-card-section class="row items-center"><div class="text-h6">Viewer link</div><q-space /><q-btn flat round dense icon="close" @click="close" /></q-card-section>
      <template v-if="target.where === 'cloud'">
        <q-card-section class="q-pt-none">Anyone with this link sees “{{ target.name }}” in the viewer, always as last saved. It works as long as the character stays in the cloud.</q-card-section>
        <q-card-section class="row no-wrap q-gutter-sm items-center q-pt-none">
          <q-input :model-value="viewerUrl(target)" dense outlined readonly class="col" />
          <q-btn unelevated no-caps color="primary" icon="content_copy" label="Copy" @click="copyLink" />
          <q-btn flat round icon="open_in_new" :href="viewerUrl(target)" target="_blank"><q-tooltip>Open in the viewer</q-tooltip></q-btn>
        </q-card-section>
      </template>
      <template v-else-if="lib.dlg.id === 'new' || !target.id || target.id === lib.draft?.id">
        <q-card-section class="q-pt-none">Save this character to the cloud first: only cloud characters have a viewer link.</q-card-section>
        <q-card-actions align="right"><q-btn unelevated no-caps color="primary" label="Save…" @click="close(); save()" /></q-card-actions>
      </template>
      <template v-else>
        <q-card-section class="q-pt-none">“{{ target.name }}” is saved in this browser. Only cloud characters have a viewer link.{{ lib.signedIn ? '' : ' Moving it needs you to sign in.' }}</q-card-section>
        <q-card-actions align="right"><q-btn flat no-caps label="Cancel" @click="close" /><q-btn unelevated no-caps color="primary" icon="cloud_upload" label="Move to cloud" @click="moveThenShare(target.id)" /></q-card-actions>
      </template>
    </q-card>
  </q-dialog>

</template>
