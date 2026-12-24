<script setup>
// PROTOTYPE (#704, owner: yes). When a change leaves more runes dormant than before (automatic bonus progression, a potency
// swap, a level change under it), a notice names the items and runes. Show runes opens the Runes dialog, with a tab per item
// when there are several. It stays until closed or used, and goes away on undo. Not shown when the only item affected is
// the one whose Runes dialog is open. Take C asks instead.
import { watch, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'
import { state } from '../editor-prototype/store.js'
import { gs } from '../gear-prototype/gear.js'
import { propStatus } from '../runes-prototype/runeRules.js'
import { dorm } from './dorm.js'
const $q = useQuasar()
let close = null
const drop = () => { close?.(); close = null }
watch(() => dorm.notice, (uids) => {
  drop(); if (!uids) return
  const items = state.gear.filter((g) => uids.includes(g.uid)); if (!items.length) return
  const line = (g) => `${g.nick || g.name}: ${propStatus(g, state).filter((x) => x.status === 'dormant').map((x) => x.name).join(', ')}`
  close = $q.notify({
    message: items.length === 1 ? `Runes went dormant on your ${items[0].nick || items[0].name.toLowerCase()}` : `Runes went dormant on ${items.length} items`,
    caption: items.length === 1 ? line(items[0]).replace(/^.*?: /, '') : items.map(line).join(' · '),
    icon: 'bedtime', color: 'grey-9', position: 'top', timeout: 0, group: false,
    actions: [{ label: 'Show runes', color: 'amber', noCaps: true, handler: () => { dorm.queue = [...uids]; gs.runes = uids[0] } }, { icon: 'close', color: 'white', round: true, dense: true, 'aria-label': 'Close' }],
    onDismiss: () => { dorm.notice = null },
  })
})
onBeforeUnmount(drop)
</script>
<template><span hidden /></template>
