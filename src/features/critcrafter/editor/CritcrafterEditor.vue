<script setup>
// The CritCrafter editor: the tab strip, and under it the Library, a character, or why a viewer link shows nothing.
import { onBeforeUnmount } from 'vue'
import '../components/critcrafter.css'
import './editor.css'
import './viewerLink/view.css'
import { problem } from './viewerLink/view.js'
import { startWatchers } from './session/watchers.js'
import { useOpenCharacter } from './session/useOpenCharacter.js'
import { useEditorKeys } from './session/useEditorKeys.js'
import TabStrip from './library/TabStrip.vue'
import LibraryPage from './library/LibraryPage.vue'
import ViewProblem from './viewerLink/ViewProblem.vue'
import EditorLayout from './shell/EditorLayout.vue'
import { rules } from './rules/rules.js'
import RulesLoading from './rules/RulesLoading.vue'
import EditorDialogs from './EditorDialogs.vue'
import ReloadBanner from './release/ReloadBanner.vue'
import ReloadFirst from './release/ReloadFirst.vue'

onBeforeUnmount(startWatchers())
const { showEditor, waiting, mustReload, loads } = useOpenCharacter()
useEditorKeys(showEditor)
</script>
<template>
  <div class="column no-wrap" style="height:100vh">
    <TabStrip />
    <ReloadBanner />
    <div class="col relative-position">
      <ViewProblem v-if="problem" />
      <ReloadFirst v-else-if="mustReload" />
      <EditorLayout v-else-if="showEditor" :key="loads" />
      <RulesLoading v-else-if="waiting && !rules.ready.value" />
      <div v-else-if="waiting" class="absolute-full" />
      <LibraryPage v-else />
    </div>
    <EditorDialogs />
  </div>
</template>
