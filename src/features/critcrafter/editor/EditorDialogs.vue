<script setup>
// Every dialog of the editor, mounted once. Each opens itself from its own module's state.
import { state } from './store/index.js'
import { ro } from './viewerLink/view.js'
import { gs } from './gear/gear.js'
import { rs } from './runes/runes.js'
import { sp } from './spells/spells.js'
import LibDialogs from './library/LibDialogs.vue'
import ViewDialogs from './viewerLink/ViewDialogs.vue'
import ExpDialogs from './exporting/ExpDialogs.vue'
import ImpConfirm from './importing/ImpConfirm.vue'
import RestoreDialog from './importing/RestoreDialog.vue'
import SignInDialogs from './account/SignInDialogs.vue'
import AcctDialogs from './account/AcctDialogs.vue'
import RuleToast from './plan/RuleToast.vue'
import StepDialog from './plan/StepDialog.vue'
import ItemPicker from './gear/ItemPicker.vue'
import ItemDialog from './gear/ItemDialog.vue'
import AttachSpells from './gear/AttachSpells.vue'
import DormNotice from './runes/DormNotice.vue'
import RunesDialog from './runes/RunesDialog.vue'
import RuneSlotPicker from './runes/RuneSlotPicker.vue'
import TransferDialog from './runes/TransferDialog.vue'
import InspectorPanel from './shell/InspectorPanel.vue'
import RulesDialog from './shell/RulesDialog.vue'
import EditModDialog from './shell/EditModDialog.vue'
import HpDialog from './shell/HpDialog.vue'
import SpellPicker from './spells/SpellPicker.vue'
import SlotTableDialog from './spells/SlotTableDialog.vue'
import CondPicker from './conditions/CondPicker.vue'
import OfferDialog from './conditions/OfferDialog.vue'
</script>
<template>
  <LibDialogs />
  <ViewDialogs />
  <ExpDialogs />
  <ImpConfirm />
  <RestoreDialog />
  <SignInDialogs />
  <AcctDialogs />
  <DormNotice />
  <RuleToast />
  <StepDialog v-if="!ro && (state.picking || state.petChoice)" />
  <ItemPicker v-if="gs.picker" :key="JSON.stringify(gs.picker)" />
  <ItemDialog />
  <AttachSpells />
  <RunesDialog />
  <RuneSlotPicker v-if="rs.pick" :key="JSON.stringify(rs.pick)" />
  <TransferDialog v-if="rs.transfer" :key="JSON.stringify(rs.transfer)" />
  <InspectorPanel />
  <RulesDialog />
  <EditModDialog />
  <SpellPicker v-if="sp.pickFor" :key="JSON.stringify(sp.pickFor)" />
  <SlotTableDialog />
  <HpDialog />
  <CondPicker />
  <OfferDialog />
</template>
