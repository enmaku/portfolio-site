<script setup>
// PROTOTYPE (#695) take C: the in-app tab strip above everything. The Library tab (A's library page) is pinned; each open character is a tab with a
// dot for unsaved changes and a ×. Only the selected tab's character is live (the toy store holds one character, so a
// tab you leave keeps no unsaved edits in this prototype; the real one would keep each tab's state and undo).
import AcctButton from '../account-prototype/AcctButton.vue' // #697
import { acct } from '../account-prototype/account.js'
import { lib, openChar, newChar, closeChar, goHome } from './library.js'
const name = (id) => (id === 'shared' ? lib.shared?.name : id === 'new' ? lib.draft?.name || 'New character' : lib.chars.find((c) => c.id === id)?.name || '?')
// #697 take C: the Account tab covers the page without closing the character under it.
const page = () => acct.take === 'C' && acct.open
const leavePage = () => { if (page()) acct.open = false }
function closeTab(id) {
  if (id !== lib.openId) { lib.openTabs = lib.openTabs.filter((t) => t !== id); return }
  closeChar()
}
</script>
<template>
  <div class="row no-wrap items-end lp-tabs">
    <div class="lp-tab row items-center no-wrap" :class="{ 'lp-tab--on': !lib.openId && !page() }" @click="leavePage(); lib.openId && goHome()"><q-icon name="local_library" size="18px" class="q-mr-xs" />Library</div>
    <div v-for="t in lib.openTabs" :key="t" class="lp-tab row items-center no-wrap" :class="{ 'lp-tab--on': t === lib.openId && !page() }" @click="leavePage(); t !== lib.openId && openChar(t)">
      <q-icon v-if="t === 'shared'" name="visibility" size="16px" class="q-mr-xs"><q-tooltip>Read-only, from a viewer link</q-tooltip></q-icon><span class="ellipsis" style="max-width:180px">{{ name(t) }}</span>
      <span v-if="t === lib.openId && lib.dirty" class="lp-dot q-ml-xs"><q-tooltip>Unsaved changes</q-tooltip></span>
      <q-btn flat round dense size="xs" icon="close" class="q-ml-xs" @click.stop="closeTab(t)"><q-tooltip>Close</q-tooltip></q-btn>
    </div>
    <q-btn flat round dense size="sm" icon="add" class="q-ml-xs q-mb-xs" @click="leavePage(); newChar()"><q-tooltip>New character</q-tooltip></q-btn>
    <AcctButton />
  </div>
</template>
<style scoped>
.lp-tabs { background:#111; padding:4px 8px 0; min-height:38px; overflow-x:auto }
.lp-tab { padding:6px 10px 6px 12px; margin-right:2px; border-radius:8px 8px 0 0; background:#1d1d1d; color:#bbb; cursor:pointer; font-size:13px; white-space:nowrap }
.lp-tab:hover { color:#fff }
.lp-tab--on { background:var(--q-dark, #1e1e1e); color:#fff; background:#2a2a2a; box-shadow:inset 0 2px 0 var(--q-primary) }
.lp-dot { width:8px; height:8px; border-radius:50%; background:#ffb300; display:inline-block }
</style>
