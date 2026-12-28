<script setup>
/**
 * Chunky card row for any sheet entry (prototype `cc-card`): name, optional stat text, cost glyph, qty and controls in the top row; trait chips on their own full-width row beneath.
 * Tapping the row emits `open` (item detail). The row itself is no control: its name is a real `<button>` (the
 * keyboard's way in, its click bubbles to the card) and the row's own controls sit beside it (#1011).
 * Slots: `stats` (extra tap targets under the name, e.g. weapon attack/damage chips, which must stop propagation)
 * and `controls` (right side: equip, raise and consumed controls).
 */
import CritcrafterCostGlyph from './CritcrafterCostGlyph.vue'
import CritcrafterTraitChips from './CritcrafterTraitChips.vue'

defineProps({
  entry: { type: Object, required: true },
  statText: { type: String, default: '' },
  qty: { type: Number, default: 0 },
  showCost: { type: Boolean, default: true },
  /** Actions screen: bold name. */
  bold: { type: Boolean, default: false },
})
defineEmits(['open'])
</script>

<template>
  <div class="cc-card cc-card--tap q-mb-xs" data-testid="cc-entry-row" @click="$emit('open')">
    <div class="row no-wrap items-center">
      <div class="col" style="min-width: 0">
        <button type="button" class="cc-open" data-testid="cc-entry-open">
          <span class="cc-open__name ellipsis" :class="{ 'text-weight-bold': bold }">
            {{ entry.name }}<span v-if="entry.count" class="text-grey-5"> ×{{ entry.count }}</span>
            <span v-if="entry.option" class="text-grey-5"> ({{ entry.option }})</span>
          </span>
          <span v-if="statText" class="cc-open__stat text-grey-5 text-caption">{{ statText }}</span>
        </button>
        <slot name="stats" />
      </div>
      <span v-if="qty > 1" class="text-grey-5 text-caption q-mr-sm" data-testid="cc-qty">×{{ qty }}</span>
      <CritcrafterCostGlyph v-if="showCost" :cost="entry.cost" />
      <slot name="controls" />
    </div>
    <CritcrafterTraitChips :traits="entry.traits" />
  </div>
</template>

<style scoped>
/* The whole column is the tap target for the row; the padding grows it to 40px while the matching negative
   margin keeps the text on the same line. */
.cc-open {
  display: block;
  width: 100%;
  padding: 8px 0;
  margin: -8px 0;
  background: none;
  border: 0;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.cc-open__name,
.cc-open__stat {
  display: block;
}
</style>
