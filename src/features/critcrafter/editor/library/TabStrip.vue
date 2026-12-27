<script setup>
// #695: the in-app tab strip above everything. The Library tab is pinned; each open character is a tab with a dot for unsaved
// changes and a ×. Only the selected tab's character is live (the store holds one character, so a tab you leave keeps no
// unsaved edits).
import AcctButton from '../account/AcctButton.vue' // #697
import { lib, openChar, newChar, closeTab, goHome, entryOf, isDraft } from './library.js'
const name = (id) => entryOf(id)?.name || (isDraft(id) ? 'New character' : '?')
const unsaved = (t) => (t === lib.openId ? lib.dirty && !lib.busy : lib.unsaved.includes(t))
const say = (t) => name(t) + (t === 'shared' ? ', read-only' : '') + (unsaved(t) ? ', unsaved changes' : '')
import HitButton from '../a11y/HitButton.vue'
import { ref, watch } from 'vue'
// Opening or leaving a character replaces the screen, and the focused row with it: go to the tab that names the new one.
const strip = ref(null)
watch(() => lib.openId, () => { if (document.activeElement === document.body) strip.value?.querySelector('[aria-current="page"]')?.focus() }, { flush: 'post' })
</script>
<template>
  <nav ref="strip" aria-label="Open characters" class="row no-wrap items-end lp-tabs">
    <div class="lp-tab ep-hitcard row items-center no-wrap" :class="{ 'lp-tab--on': !lib.openId }" @click="lib.openId && goHome()"><q-icon name="local_library" size="18px" class="q-mr-xs" /><HitButton :aria-current="lib.openId ? undefined : 'page'">Library</HitButton></div>
    <!-- #851: many open characters make the tabs wider than the window, and they scroll in this region only, so the + button
         and the account button beside it stay in view. -->
    <div class="lp-tabs__scroll row no-wrap items-end">
      <div v-for="t in lib.openTabs" :key="t" class="lp-tab ep-hitcard row items-center no-wrap" :class="{ 'lp-tab--on': t === lib.openId }" @click="t !== lib.openId && openChar(t)">
        <q-icon v-if="t === 'shared'" name="visibility" size="16px" class="q-mr-xs"><q-tooltip>Read-only, from a viewer link</q-tooltip></q-icon><HitButton class="ellipsis" style="max-width:180px" :aria-current="t === lib.openId ? 'page' : undefined" :aria-label="say(t)">{{ name(t) }}</HitButton>
        <span v-if="unsaved(t)" class="lp-dot q-ml-xs"><q-tooltip>Unsaved changes</q-tooltip></span>
        <q-btn flat round dense size="xs" icon="close" class="q-ml-xs" :aria-label="`Close ${name(t)}`" @click.stop="closeTab(t)"><q-tooltip>Close</q-tooltip></q-btn>
      </div>
    </div>
    <div class="lp-tabs__end row no-wrap items-end">
      <q-btn flat round dense size="sm" icon="add" aria-label="New character" class="q-ml-xs q-mb-xs" @click="newChar()"><q-tooltip>New character</q-tooltip></q-btn>
      <AcctButton />
    </div>
  </nav>
</template>
<style scoped>
.lp-tabs { background:#111; padding:4px 8px 0; min-height:38px }
/* #851: the open character tabs scroll here and nowhere else; the controls after them keep their room. */
.lp-tabs__scroll { flex:1 1 auto; min-width:0; overflow-x:auto; overflow-y:hidden }
.lp-tabs__end { flex:0 0 auto }
.lp-tab { padding:6px 10px 6px 12px; margin-right:2px; border-radius:8px 8px 0 0; background:#1d1d1d; color:#bbb; cursor:pointer; font-size:13px; white-space:nowrap }
.lp-tab:hover { color:#fff }
.lp-tab--on { background:var(--q-dark, #1e1e1e); color:#fff; background:#2a2a2a; box-shadow:inset 0 2px 0 var(--q-primary) }
.lp-dot { width:8px; height:8px; border-radius:50%; background:#ffb300; display:inline-block }
</style>
