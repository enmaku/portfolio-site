<script setup>
// PROTOTYPE (#698) take C: a page over the character that sets Pathbuilder beside CritCrafter. Choices are fixed right here: a row opens
// the ordinary picker on top. The sheet is one click away, and the top bar's Import chip comes back.
import { imp, GROUPS, inGroup, goTo, usePb, ok, okAll, tickable, rep } from './imp.js'
import { charName } from '../choices-prototype/choices.js'
</script>
<template>
  <div v-if="imp.report && rep" class="absolute-full scroll im-page"><div class="q-pa-lg" style="max-width:1100px;margin:0 auto">
    <div class="row items-center q-mb-md"><div class="text-h5 col">Imported “{{ charName() }}”</div><q-btn v-if="tickable" flat no-caps label="All look right" class="q-mr-sm" @click="okAll" /><q-btn unelevated no-caps color="primary" icon-right="arrow_forward" label="Go to the sheet" @click="imp.report = false" /></div>
    <div v-if="rep.pets" class="q-mb-md">Pet choices copied from the viewer: {{ rep.pets.join(', ') }}.</div>
    <q-markup-table flat bordered separator="horizontal" class="cc-card q-pa-none" wrap-cells><thead><tr><th class="text-left" style="width:34%" /><th class="text-left" style="width:24%">Pathbuilder</th><th class="text-left" style="width:24%">CritCrafter</th><th /></tr></thead>
      <tbody v-for="(g, k) in GROUPS" :key="k"><tr class="im-head"><td colspan="4"><q-icon :name="g.icon" :color="g.color" size="20px" class="q-mr-sm" /><b>{{ g.label }}</b><span class="text-grey-5 q-ml-md">{{ g.note }}</span></td></tr>
        <tr v-for="i in inGroup(k)" :key="i.id"><td>{{ i.title }}<div v-if="i.why" class="text-caption text-grey-5">{{ i.why }}</div></td><td>{{ i.pb }}</td><td :class="i.group === 'enter' && !i.done ? 'text-warning' : ''">{{ i.cc }}</td>
          <td class="text-right" style="white-space:nowrap"><q-btn v-if="k === 'enter' || k === 'guess'" flat dense no-caps :label="k === 'enter' && !i.done ? 'Choose' : 'Change'" class="q-mr-sm" @click="goTo(i)" /><q-btn v-else-if="k === 'differ' && !i.fixed" flat dense no-caps :label="`Use ${i.pb}`" :class="i.wait ? 'im-wait' : ''" @click="i.wait || usePb(i)"><q-tooltip>{{ i.wait ? 'Enter the missing choices first' : 'Adds a custom modifier' }}</q-tooltip></q-btn>
            <q-btn v-if="k !== 'enter'" flat round dense icon="check" :color="i.done ? 'positive' : 'grey-6'" aria-label="Looks right" @click="ok(i)"><q-tooltip>Looks right</q-tooltip></q-btn><q-icon v-else :name="i.done ? 'check' : 'radio_button_unchecked'" :color="i.done ? 'positive' : 'warning'" size="20px" class="q-mx-sm" /></td></tr></tbody></q-markup-table>
  </div></div>
</template>
<style scoped>.im-page { background: var(--q-dark-page, #121212); z-index: 2100 } .im-head td { background: rgba(255,255,255,.05) }</style>
