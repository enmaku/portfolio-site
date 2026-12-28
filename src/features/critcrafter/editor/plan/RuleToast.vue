<script setup>
// #675: says what turning a variant rule on or off changed, and what deleting dormant picks removed.
import { watch } from 'vue'
import { useQuasar } from 'quasar'
import { vs } from './variants.js'
const $q = useQuasar()
watch(() => vs.toast?.at, () => { const t = vs.toast; if (t) $q.notify({ message: t.message, caption: t.caption, icon: 'tune', color: 'grey-9', timeout: 4500, position: 'top' }) })
</script>
<template><span hidden /></template>
