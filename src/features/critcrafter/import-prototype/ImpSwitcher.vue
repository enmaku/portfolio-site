<script setup>
// PROTOTYPE (#698). The floating bar: canned ids and files to import. Not part of the design.
import { FILES, gotFile, submitId, openStart, enterBoosts, items } from './imp.js'
import { lib, goHome } from '../library-prototype/library.js'
import { acct } from '../account-prototype/account.js'
const IDS = [['204815', 'New, with viewer pet choices'], ['118822', 'One you already have'], ['999', 'Not on Pathbuilder'], ['ysolde', 'Not an id']]
function id(v) { if (lib.openId) { goHome(); setTimeout(() => id(v), 500); return } openStart(v); setTimeout(() => submitId(v), 500) }
</script>
<template>
  <div class="ep-switcher row items-center no-wrap">
    <q-btn-dropdown flat dense no-caps no-wrap label="Try an id"><q-list dense><q-item v-for="[v, l] in IDS" :key="v" v-close-popup clickable @click="id(v)"><q-item-section>{{ v }}: {{ l }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn-dropdown flat dense no-caps no-wrap label="Try a file"><q-list dense><q-item v-for="(f, k) in FILES" :key="k" v-close-popup clickable @click="gotFile(k)"><q-item-section>{{ f.label }}</q-item-section></q-item></q-list></q-btn-dropdown>
    <q-btn v-if="items.some((i) => i.group === 'enter' && !i.done)" flat dense no-caps no-wrap label="Fill in the boosts" text-color="deep-orange-8" @click="enterBoosts" />
    <q-btn flat dense no-caps no-wrap :label="acct.net === 'ok' ? 'Online' : 'Offline'" :text-color="acct.net === 'ok' ? undefined : 'deep-orange-8'" @click="acct.net = acct.net === 'ok' ? 'offline' : 'ok'" />
  </div>
</template>
