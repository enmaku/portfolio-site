<script setup>
/**
 * Gear: tappable "Bulk n / limit", then Weapons, Shields, Armor, Consumables, Gear groups. Equip, grip,
 * raise and consumed controls live in the row `controls` slot and drive the table store (#504); weapon
 * attack and damage-bonus chips open breakdowns, the rest of a row opens item detail (shared sheet host).
 */
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import { useCritcrafterTableStore } from '../../../stores/critcrafterTable.js'
import { useCritcrafterViewerStore } from '../../../stores/critcrafterViewer.js'
import CritcrafterEntryRow from '../components/CritcrafterEntryRow.vue'
import CritcrafterUsageBoxes from '../components/CritcrafterUsageBoxes.vue'
import StatNumber from '../detail/StatNumber.vue'
import { openDetail } from '../detail/sheetStack.js'
import { EQUIP_ICON, RAISE_ICON } from '../components/critcrafterIcons.js'
import { armorControl, consumableUsage, handsLabel, shieldControl, weaponControl } from '../table/tableView.js'
import { bulkView, damageText, gearGroupsView, signed, weaponChipTargets } from '../viewer/screenModel.js'

const props = defineProps({ sheet: { type: Object, required: true } })

const $q = useQuasar()
const table = useCritcrafterTableStore()
const viewer = useCritcrafterViewerStore()
const groups = computed(() => gearGroupsView(props.sheet.gear))
const bulk = computed(() => bulkView(props.sheet.gear.bulk))
const state = computed(() => table.table)
const ready = computed(() => table.sheet === props.sheet && state.value !== null)

const caption = (g) =>
  (g.id === 'weapons' || g.id === 'shields') && ready.value
    ? handsLabel(props.sheet, state.value)
    : `${g.count} ${g.count === 1 ? 'item' : 'items'}`
const weapon = (e) => weaponControl(props.sheet, state.value, e.key)
const armor = (e) => armorControl(state.value, e.key)
const shield = (e) => shieldControl(state.value, e.key)
const usage = (e) => consumableUsage(props.sheet, state.value, e.key)

/** Run a store action and toast whatever it moved ("Put away sword"). */
function act(fn) {
  for (const message of fn()) $q.notify({ message, icon: 'backpack', timeout: 1800 })
}

function statText(group, e) {
  if (group === 'shields') return `${e.acBonus ? `+${e.acBonus.value}` : '?'} AC · Hardness ${e.hardness ?? '?'} · HP ${e.hp ?? '?'} · BT ${e.bt ?? '?'}`
  if (group === 'armor') return `AC ${e.acTotal ? e.acTotal.value : '?'}`
  return ''
}
</script>

<template>
  <div data-testid="cc-screen-gear">
    <div class="q-mb-xs" data-testid="cc-bulk">
      <div class="row items-center no-wrap" :class="bulk.over ? 'text-amber-3' : 'text-grey-5'">
        <StatNumber :target="{ label: 'Bulk', stat: sheet.gear.bulk, signed: false, note: bulk.note }">{{ bulk.line }}</StatNumber>
      </div>
      <div v-if="bulk.note" class="text-caption text-amber-3" data-testid="cc-bulk-note">{{ bulk.note }}</div>
    </div>
    <div v-if="groups.length === 0" class="text-body2 cc-muted" data-testid="cc-empty">No gear in this build</div>
    <q-expansion-item v-for="g in groups" :key="g.id" v-bind="viewer.expand(`gear:${g.id}`, true)" dark expand-separator class="cc-exp" header-class="cc-exp-head" :label="g.label" :caption="caption(g)" data-testid="cc-gear-group">
      <CritcrafterEntryRow
        v-for="e in g.entries"
        :key="e.key"
        :entry="e"
        :qty="g.id === 'consumables' ? 0 : e.qty"
        :stat-text="statText(g.id, e)"
        :show-cost="false"
        @open="openDetail(e)"
      >
        <template v-if="g.id === 'weapons'" #stats>
          <div class="cc-wstat row items-center text-grey-5 text-caption">
            <StatNumber :target="weaponChipTargets(e).attack" data-chip="attack">{{ signed(e.attack.value) }}</StatNumber>
            <StatNumber :target="weaponChipTargets(e).damage" data-chip="damage">{{ damageText(e) }}</StatNumber>
          </div>
        </template>
        <template v-if="ready" #controls>
          <template v-if="g.id === 'weapons'">
            <button
              v-if="weapon(e).versatile"
              type="button"
              class="cc-hands cc-hands--tap row no-wrap items-center"
              :aria-label="`${e.name}: ${weapon(e).hands} hands, tap to switch grip`"
              data-testid="cc-grip"
              @click.stop="act(() => table.toggleGrip(e.key))"
              @keyup.enter.stop
              @keyup.space.stop
            >
              <q-icon name="swap_horiz" size="16px" class="q-mr-xs" />
              <q-icon v-for="i in weapon(e).hands" :key="i" name="pan_tool" size="20px" />
            </button>
            <span v-else-if="weapon(e).hands" class="cc-hands row no-wrap items-center" data-testid="cc-hands" :aria-label="`${weapon(e).hands} hands`">
              <q-icon v-for="i in weapon(e).hands" :key="i" name="pan_tool" size="20px" />
            </span>
            <button
              v-if="weapon(e).hands"
              type="button"
              class="cc-equip row items-center justify-center"
              :class="{ 'cc-equip--on': weapon(e).held }"
              :aria-pressed="weapon(e).held"
              :aria-label="`${weapon(e).held ? 'Put away' : 'Hold'} ${e.name}`"
              data-testid="cc-hold"
              @click.stop="act(() => table.toggleWeapon(e.key))"
              @keyup.enter.stop
              @keyup.space.stop
            ><q-icon :name="EQUIP_ICON.weapon" size="30px" /></button>
          </template>
          <template v-else-if="g.id === 'shields'">
            <span class="cc-hands row no-wrap items-center" :class="{ 'cc-hands--dim': e.buckler && !shield(e).raised }" aria-hidden="true">
              <q-icon name="pan_tool" size="20px" />
            </span>
            <button
              type="button"
              class="cc-equip row items-center justify-center"
              :class="{ 'cc-equip--on': shield(e).raised, 'cc-equip--locked': !shield(e).canRaise }"
              :disabled="!shield(e).canRaise"
              :aria-pressed="shield(e).raised"
              :aria-label="`${shield(e).raised ? 'Lower' : 'Raise'} ${e.name}`"
              data-testid="cc-raise"
              @click.stop="act(() => table.setShieldRaised(!shield(e).raised))"
              @keyup.enter.stop
              @keyup.space.stop
            ><q-icon :name="RAISE_ICON" size="30px" /></button>
            <button
              type="button"
              class="cc-equip row items-center justify-center"
              :class="{ 'cc-equip--on': shield(e).equipped }"
              :aria-pressed="shield(e).equipped"
              :aria-label="`${shield(e).equipped ? 'Unequip' : 'Equip'} ${e.name}`"
              data-testid="cc-equip-shield"
              @click.stop="act(() => table.toggleShield(e.key))"
              @keyup.enter.stop
              @keyup.space.stop
            ><q-icon :name="EQUIP_ICON.shield" size="30px" /></button>
          </template>
          <button
            v-else-if="g.id === 'armor'"
            type="button"
            class="cc-equip row items-center justify-center"
            :class="{ 'cc-equip--on': armor(e).worn }"
            :aria-pressed="armor(e).worn"
            :aria-label="`${armor(e).worn ? 'Take off' : 'Wear'} ${e.name}`"
            data-testid="cc-wear"
            @click.stop="act(() => table.toggleArmor(e.key))"
            @keyup.enter.stop
            @keyup.space.stop
          ><q-icon :name="EQUIP_ICON.armor" size="30px" /></button>
          <CritcrafterUsageBoxes
            v-else-if="g.id === 'consumables'"
            :used="usage(e).used"
            :max="usage(e).max"
            label="consumed"
            @cycle="act(() => table.cycleConsumable(e.key))"
          />
        </template>
      </CritcrafterEntryRow>
    </q-expansion-item>
  </div>
</template>

<style scoped>
.cc-muted {
  color: var(--q-secondary);
}
/* Left-align the chips with the item name (like the armor "AC n" line); the tap area extends right. */
.cc-wstat :deep(.cc-statnum) {
  min-width: 0;
  min-height: 0;
  /* Vertical padding grows the tap target to 40px; the matching negative margin keeps the layout
     height equal to a plain caption line, like the armor "AC n" line. */
  padding: 10px 16px 10px 0;
  margin: -10px 0;
  text-align: left;
}
</style>
