<script setup>
// (#704, owner: yes). When a change leaves more runes dormant than before (automatic bonus progression, a potency
// swap, a level change under it), a notice names the items and runes. Show runes opens the Runes dialog, with a tab per item
// when there are several. It stays until closed or used, and goes away on undo. Not shown when the only item affected is
// the one whose Runes dialog is open. #905: later items join the open notice.
import { watch, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'
import { dorm, dormItems, dormWords, showDormRunes } from './dorm.js'
const $q = useQuasar()
let current = null
const drop = () => { const previous = current; current = null; previous?.() }
watch(() => dorm.notice, (uids) => {
  drop(); if (!uids) return
  const items = dormItems(uids); if (!items.length) return
  const handle = $q.notify({
    ...dormWords(items), icon: 'bedtime', color: 'grey-9', position: 'top', timeout: 0, group: false,
    actions: [{ label: 'Show runes', color: 'amber', noCaps: true, handler: () => showDormRunes(items.map((g) => g.uid)) }, { icon: 'close', color: 'white', round: true, dense: true, 'aria-label': 'Close' }],
    onDismiss: () => { if (current === handle) dorm.notice = null },
  })
  current = handle
})
onBeforeUnmount(() => { drop(); dorm.notice = null })
</script>
<template><span hidden /></template>
