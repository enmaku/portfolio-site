<script setup>
/** Stats: Rest row, Reset tracking, then Saves, Abilities, DC & attack as card grids in ruled sections, then a collapsed Features expansion. */
import { computed } from 'vue'
import { useCritcrafterViewerStore } from '../../../stores/critcrafterViewer.js'
import StatNumber from '../detail/StatNumber.vue'
import { openDetail } from '../detail/sheetStack.js'
import { statsScreenView } from '../detail/statsModel.js'
import { featureGroups } from '../detail/featuresModel.js'
import CritcrafterRests from '../components/CritcrafterRests.vue'
import CritcrafterResetTracking from '../components/CritcrafterResetTracking.vue'

const props = defineProps({ sheet: { type: Object, required: true } })
const viewer = useCritcrafterViewerStore()
const view = computed(() => statsScreenView(props.sheet))
const groups = computed(() => featureGroups(props.sheet.features))
</script>

<template>
  <div class="cc-stats" data-testid="cc-stats">
    <CritcrafterRests />
    <CritcrafterResetTracking />
    <q-separator dark class="cc-sep" />

    <div class="cc-label">Saves</div>
    <div class="cc-statgrid">
      <div v-for="s in view.saves" :key="s.id" data-testid="cc-save">
        <div class="cc-card cc-statcell text-center"><div class="text-caption">{{ s.label }}</div><div class="text-h6"><StatNumber :target="s" class="cc-statcard" /></div></div>
      </div>
    </div>

    <q-separator dark class="cc-sep" />
    <div class="cc-label">Abilities</div>
    <div class="cc-statgrid">
      <div v-for="a in view.abilities" :key="a.id" data-testid="cc-ability">
        <div class="cc-card cc-statcell text-center"><div class="text-caption">{{ a.label }}</div><div class="text-h6">{{ a.mod }}</div></div>
      </div>
    </div>

    <q-separator dark class="cc-sep" />
    <div class="cc-label">DC &amp; attack</div>
    <div class="cc-statgrid">
      <div v-for="d in view.dc" :key="d.label" data-testid="cc-dc">
        <div class="cc-card cc-statcell text-center"><div class="text-caption">{{ d.label }}</div><div class="text-h6"><StatNumber :target="d" class="cc-statcard" /></div></div>
      </div>
    </div>

    <template v-if="groups.length">
      <q-separator dark class="cc-sep" />
      <q-expansion-item v-bind="viewer.expand('stats:features', false)" dark expand-separator label="Features" class="cc-exp" header-class="cc-exp-head" data-testid="cc-features">
        <div v-for="g in groups" :key="g.id" class="q-mb-sm">
          <div class="cc-label q-mt-sm">{{ g.label }}</div>
          <div
            v-for="r in g.rows"
            :key="r.key"
            class="cc-card cc-card--tap q-mb-xs row items-center no-wrap"
            data-testid="cc-feature"
            @click="openDetail(r.entry)"
          >
            <div class="col ellipsis">{{ r.title }}</div>
            <div v-if="r.levelLabel" class="text-caption text-grey-5 q-mr-sm">Lv {{ r.levelLabel }}</div>
            <q-icon v-if="!r.entry.rules" name="open_in_new" size="16px" />
          </div>
        </div>
      </q-expansion-item>
    </template>
  </div>
</template>

<style scoped>
.cc-statcard {
  min-height: 0;
}
/* Three columns, every row as tall as the tallest card, so all boxes are the same height. */
.cc-statgrid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: 1fr;
  gap: 8px;
}
.cc-statcell {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
</style>
