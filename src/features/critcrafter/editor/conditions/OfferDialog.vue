<script setup>
// #666: the 0 HP offer: dying is offered after HP reaches 0, never applied by itself (#661).
import { state } from '../store/index.js'
import { takeOffer, whoName } from './condActions.js'
</script>
<template>
  <q-dialog :aria-label="state.offer?.title" :model-value="!!state.offer" @hide="state.offer = null">
    <q-card v-if="state.offer" class="tt-dialog-card" style="width:380px">
      <q-card-section>
        <div class="cc-label">{{ whoName(state.offer.who) }}</div>
        <div class="text-h6">{{ state.offer.title }}</div>
        <div class="text-grey-4">{{ state.offer.text }}</div>
      </q-card-section>
      <q-card-section class="column q-gutter-sm q-pt-none">
        <q-btn v-for="o in state.offer.options" :key="o.label" no-caps unelevated :color="o.danger ? 'negative' : 'primary'" :label="o.label" @click="takeOffer(o)" />
        <q-btn flat no-caps label="Not now" v-close-popup />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>
