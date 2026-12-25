<script setup>
// PROTOTYPE (#698) take A: the report opens as a dialog over the new character. Read it, jump to a row, or close it; it reopens from Details.
import { imp, GROUPS, inGroup, goTo, usePb, rep } from './imp.js'
import { charName } from '../choices-prototype/choices.js'
</script>
<template>
  <q-dialog v-model="imp.report" no-route-dismiss><q-card v-if="rep" class="tt-dialog-card column no-wrap" style="width:620px;max-width:92vw;max-height:84vh">
    <q-card-section class="row items-center no-wrap"><div class="text-h6">Imported “{{ charName() }}”</div><q-space /><q-btn flat round dense icon="close" aria-label="Close" @click="imp.report = false" /></q-card-section>
    <q-card-section class="q-pt-none scroll">
      <div v-if="rep.pets" class="q-mb-md">Pet choices copied from the viewer: {{ rep.pets.join(', ') }}.</div>
      <div v-for="(g, k) in GROUPS" :key="k" class="q-mb-md">
        <div class="row items-center"><q-icon :name="g.icon" :color="g.color" size="20px" class="q-mr-sm" /><b>{{ g.label }}</b></div><div class="text-caption text-grey-5">{{ g.note }}</div>
        <q-list dense separator><q-item v-for="i in inGroup(k)" :key="i.id" clickable class="q-px-sm" @click="goTo(i)">
          <q-item-section><q-item-label>{{ i.title }}</q-item-label><q-item-label caption>{{ k === 'differ' ? `Pathbuilder ${i.pb}, CritCrafter ${i.cc}. ${i.why}.` : k === 'enter' ? `Pathbuilder has ${i.pb}` : k === 'guess' ? i.cc : i.pb }}</q-item-label></q-item-section>
          <q-item-section side><q-icon v-if="i.fixed" name="check" color="positive" /><q-btn v-else-if="k === 'differ'" flat dense no-caps size="sm" :label="`Use ${i.pb}`" :class="i.wait ? 'im-wait' : ''" @click.stop="i.wait || usePb(i)"><q-tooltip>{{ i.wait ? 'Enter the missing choices first' : 'Adds a custom modifier' }}</q-tooltip></q-btn><q-icon v-else name="chevron_right" /></q-item-section></q-item></q-list>
      </div>
    </q-card-section>
    <q-card-actions align="right"><q-btn unelevated no-caps color="primary" label="Done" @click="imp.report = false" /></q-card-actions></q-card></q-dialog>
</template>
