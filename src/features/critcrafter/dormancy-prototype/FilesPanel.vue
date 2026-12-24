<script setup>
// PROTOTYPE (#704). NOT part of the design: shows live what the saved file and the Pathbuilder export say about the runes of
// the item in the Runes dialog (or of every item with property runes), and what reading each one back gives.
import { computed } from 'vue'
import { state } from '../editor-prototype/store.js'
import { gs, fullName } from '../gear-prototype/gear.js'
import { kindOf } from '../runes-prototype/runeRules.js'
import { nativeItem, pbRow, readBack } from './runeFiles.js'
import { dorm } from './dorm.js'
// Short lists of plain values on one line, so the file stays readable in a narrow panel.
const text = (o) => JSON.stringify(o, null, 2).replace(/\{\s+("id": "rune[^}]*?)\s+\}/g, (m, x) => `{ ${x.replace(/\s*\n\s*/g, ' ')} }`)
const blocks = computed(() => state.gear.filter((g) => ['weapon', 'armor'].includes(kindOf(g)) && g.runes?.props?.length && (!gs.runes || g.uid === gs.runes)).map((g) => {
  const native = text(nativeItem(g)); const pb = text(pbRow(g, state))
  return { g, files: [
    { title: 'Saved character', text: native, back: readBack(g, native, 'native', state) },
    { title: 'Pathbuilder export', text: pb, back: readBack(g, pb, 'pb', state), pb: true }] }
}))
</script>
<template>
  <div class="df-panel">
    <div class="row items-center no-wrap"><b class="col">What the files say <span class="text-grey-5 text-weight-regular">(prototype only)</span></b><q-btn flat round dense size="sm" icon="close" aria-label="Close" @click="dorm.files = false" /></div>
    <div v-if="!blocks.length" class="text-caption text-grey-5">No item with property runes here. Use a button on the bar below.</div>
    <div v-for="b in blocks" :key="b.g.uid" class="q-mt-sm">
      <div class="text-weight-medium">{{ fullName(b.g) }}</div>
      <div v-for="f in b.files" :key="f.title" class="q-mt-sm">
        <div class="cc-label">{{ f.title }}</div>
        <pre class="df-pre">{{ f.text }}</pre>
        <div class="text-caption row items-start no-wrap"><q-icon :name="f.back.same ? 'check' : 'warning'" :color="f.back.same ? 'positive' : 'warning'" size="16px" class="q-mr-xs" /><span>Read back: {{ f.back.active.join(', ') || 'none' }} active<template v-if="f.back.dormant.length">, {{ f.back.dormant.join(', ') }} dormant</template><template v-if="f.pb && f.back.dormant.length">. Pathbuilder itself counts all {{ f.back.active.length + f.back.dormant.length }}.</template></span></div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.df-panel { position: fixed; right: 12px; top: 56px; bottom: 76px; width: min(400px, 40vw); z-index: 6900; overflow: auto; padding: 10px 14px; border-radius: 8px; background: #10181c; color: #fff; border: 1px dashed #ff9800; box-shadow: 0 6px 24px rgba(0,0,0,.6); }
.df-pre { margin: 4px 0; padding: 8px 10px; border-radius: 6px; background: #000; font-size: 11.5px; line-height: 1.45; white-space: pre-wrap; }
</style>
