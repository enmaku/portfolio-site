<script setup>
// (#662): shared caster header: name, tradition, DC / attack (click for Breakdown in the real editor), table-source chip, issue chip.
import { engine, fmt, inspect, state } from '../store/index.js'
import { useQuasar } from 'quasar'
import { ref } from 'vue'
import { sp, stats, issuesOf, deletable, deleteSource } from './spells.js'
import { gs } from '../gear/gear.js'
const props = defineProps({ c: { type: Object, required: true }, compact: Boolean, edit: Boolean, expanded: Boolean })
const $q = useQuasar()
// #1028: the warnings are the chip's name, and its tooltip also shows on focus and on a press.
const issueTip = ref(null)
const showIssues = (e) => { if (e.target.matches(':focus-visible')) issueTip.value?.show() }
function addSpell() { sp.pickFor = { key: props.c.key, list: { prepared: 'book', spontaneous: 'rep', item: 'item' }[props.c.type], rank: null } }
function del() { $q.dialog({ title: 'Delete source', message: `Delete ${props.c.name} and its spells?`, cancel: true, ok: { label: 'Delete', color: 'negative', flat: true }, dark: true }).onOk(() => deleteSource(props.c)) }
import ChipBtn from '../a11y/ChipBtn.vue'
import CondNum from '../conditions/CondNum.vue'
import HitButton from '../a11y/HitButton.vue'
</script>
<template>
  <div class="row items-center no-wrap q-gutter-x-sm">
    <div class="col"><div class="cc-source-name"><HitButton :aria-expanded="expanded">{{ c.name }}</HitButton></div><div class="text-caption" :class="c.type === 'unsupported' ? 'text-info' : 'text-grey-5'" style="text-transform:capitalize"><template v-if="c.tradition">{{ c.tradition }} · </template>{{ c.type }}<template v-if="c.kind === 'archetype'"> · archetype</template><span v-if="c.fromItem" style="text-transform:none"> · from your {{ c.from.name }}, {{ c.from.where }}<q-tooltip>Follows the item in Gear: it goes when the item is sold, deleted or not carried.</q-tooltip></span><span v-if="c.fromWands" style="text-transform:none"> · from {{ c.wands.length }} wand{{ c.wands.length > 1 ? 's' : '' }} you carry</span></div></div>
    <template v-if="c.type !== 'unsupported' && c.type !== 'item'"><ChipBtn v-if="!compact && !edit" dense outline @click.stop="c.engine && inspect(`spell-dc:${c.key}`)">DC <CondNum :row="engine.byKey[`spell-dc:${c.key}`]">{{ stats(c, engine).dc }}</CondNum></ChipBtn><ChipBtn v-if="!compact && !edit" dense outline @click.stop="c.engine && inspect(`spell-attack:${c.key}`)"><CondNum :row="engine.byKey[`spell-attack:${c.key}`]">{{ fmt(stats(c, engine).atk) }}</CondNum> atk</ChipBtn></template>
    <ChipBtn v-if="edit && c.fromItem && state.options.attachSpells" dense outline icon="bolt" @click.stop="gs.attach = c.fromItem">Edit spells<q-tooltip>This staff's spells are set on the item</q-tooltip></ChipBtn>
    <ChipBtn v-if="edit && c.type !== 'unsupported' && !c.fromItem && !c.fromWands && !c.nexus" dense outline :aria-label="`Add a spell to ${c.name}`" icon="add" @click.stop="addSpell">Spell<q-tooltip>{{ { prepared: c.fromList ? 'Add a spell to prepare from' : 'Add a spell to the spellbook', spontaneous: 'Add a spell to the repertoire', item: 'Add a spell to this item' }[c.type] }}</q-tooltip></ChipBtn>
    <ChipBtn v-if="edit && c.type !== 'item'" dense outline @click.stop="sp.adjust = c.key">Spell slots<q-tooltip> {{ c.table.label }}. Click for the source and a custom modifier.</q-tooltip></ChipBtn>
    <ChipBtn v-if="issuesOf(c).length" dense color="warning" text-color="black" icon="warning" :aria-label="`${issuesOf(c).length} warning${issuesOf(c).length > 1 ? 's' : ''}: ${issuesOf(c).join('; ')}`" @click.stop="issueTip?.show()" @focus="showIssues" @blur="issueTip?.hide()">{{ issuesOf(c).length }}<q-tooltip ref="issueTip"><div v-for="i in issuesOf(c)" :key="i">{{ i }}</div></q-tooltip></ChipBtn>
    <q-btn v-if="edit && c.custom" dense flat round icon="edit" :aria-label="`Edit ${c.name}`" @click.stop="sp.editSource = c.key"><q-tooltip>Edit this source</q-tooltip></q-btn>
    <q-btn v-if="edit && deletable(c)" dense flat round icon="delete" color="negative" :aria-label="`Delete ${c.name}`" @click.stop="del"><q-tooltip>Delete this source</q-tooltip></q-btn>
  </div>
</template>
