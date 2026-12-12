<script setup>
/** Pets: picker, per-pet topper, Stats / Attacks / Abilities segments. View logic lives in petsModel. */
import { computed, inject, ref, watch } from 'vue'
import { useCritcrafterTableStore } from '../../../stores/critcrafterTable.js'
import { useCritcrafterViewerStore } from '../../../stores/critcrafterViewer.js'
import CritcrafterPetQuestions from '../components/CritcrafterPetQuestions.vue'
import CritcrafterEntryRow from '../components/CritcrafterEntryRow.vue'
import CritcrafterRankPips from '../components/CritcrafterRankPips.vue'
import CritcrafterTraitChips from '../components/CritcrafterTraitChips.vue'
import StatNumber from '../detail/StatNumber.vue'
import { openDetail } from '../detail/sheetStack.js'
import {
  familiarLiveAc,
  orderPets,
  petAbilitiesView,
  petHasAnswers,
  petAttacksView,
  petPicker,
  petSegments,
  petStatsView,
  petTopper,
} from '../viewer/petsModel.js'
import { PET_ANSWERS_KEY } from '../viewer/petAnswers.js'

const props = defineProps({ sheet: { type: Object, required: true } })
const emit = defineEmits(['open-hp', 'open-pet-hp'])
const table = useCritcrafterTableStore()
const viewer = useCritcrafterViewerStore()
const answerActions = inject(PET_ANSWERS_KEY, null)
const answerBusy = computed(() => answerActions?.answering?.value === true)

const pets = computed(() => orderPets(props.sheet.pets ?? []))
const picker = computed(() => petPicker(pets.value))
const selectedKey = ref(pets.value.some((p) => p.key === viewer.petKey) ? viewer.petKey : (pets.value[0]?.key ?? null))
watch(pets, (list) => {
  if (!list.some((p) => p.key === selectedKey.value)) selectedKey.value = list[0]?.key ?? null
})
watch(selectedKey, (k) => viewer.setPetKey(k))
const pet = computed(() => pets.value.find((p) => p.key === selectedKey.value) ?? pets.value[0])

const liveAc = computed(() => (table.table ? familiarLiveAc(props.sheet, table.table) : props.sheet.header.unarmoredAc))
const topper = computed(() => petTopper(pet.value, { liveAc: liveAc.value, track: table.petTrack(pet.value.key) }))
const segments = computed(() => petSegments(pet.value))
const segment = ref(viewer.petSegment)
watch(segment, (s) => viewer.setPetSegment(s))
watch([segments, selectedKey], () => {
  if (!segments.value.some((s) => s.id === segment.value)) segment.value = segments.value[0]?.id ?? 'abilities'
}, { immediate: true })
const stats = computed(() => petStatsView(pet.value))
const attacks = computed(() => petAttacksView(pet.value))
const abilities = computed(() => petAbilitiesView(pet.value))
</script>

<template>
  <div v-if="pet" data-testid="cc-screen-pets">
    <q-select
      v-if="picker.show"
      v-model="selectedKey"
      :options="picker.options"
      option-value="value"
      option-label="label"
      emit-value
      map-options
      dark
      filled
      dense
      label="Pet"
      class="q-mb-sm"
      data-testid="cc-pet-picker"
    />

    <div class="cc-hero q-pa-md q-mb-sm" data-testid="cc-pet-topper">
      <div class="text-h6 ellipsis">{{ topper.title }}</div>
      <div class="text-caption text-grey-4 q-mb-sm">{{ topper.caption }}</div>
      <div class="row text-center items-center">
        <div class="col-4">
          <div v-if="topper.hp.mode === 'shared'" class="cc-pet-hp" role="button" tabindex="0" data-testid="cc-pet-hp" @click="emit('open-hp')" @keydown.enter="emit('open-hp')">
            <div class="text-h5">{{ table.hp }} / {{ table.maxHp }}</div>
            <div class="text-caption">HP · {{ topper.hp.caption }}</div>
          </div>
          <div v-else data-testid="cc-pet-hp">
            <template v-if="topper.hp.mode === 'pet'">
              <div class="text-h5">
                <span role="button" tabindex="0" data-testid="cc-pet-hp-current" @click="emit('open-pet-hp', pet.key)" @keydown.enter="emit('open-pet-hp', pet.key)">{{ topper.hp.current }}</span>
                / <StatNumber :target="topper.hp.target" />
              </div>
              <div class="text-caption">HP<span v-if="topper.hp.temp"> · +{{ topper.hp.temp }} temp</span></div>
            </template>
            <template v-else>
              <div class="text-h5">{{ topper.hp.text }}</div>
              <div class="text-caption">HP</div>
            </template>
          </div>
        </div>
        <div class="col">
          <div class="text-h5" data-testid="cc-pet-ac"><StatNumber v-if="topper.ac" :target="topper.ac" /><template v-else>—</template></div>
          <div class="text-caption">AC</div>
        </div>
        <div class="col">
          <div class="text-h5"><StatNumber v-if="topper.perception" :target="topper.perception" /><template v-else>—</template></div>
          <div class="text-caption">Perc</div>
        </div>
        <div class="col">
          <div class="text-h5" data-testid="cc-pet-speed">{{ topper.speed }}</div>
          <div class="text-caption">Speed</div>
        </div>
      </div>
    </div>

    <CritcrafterPetQuestions :pet="pet" />

    <div v-if="pet.note && segments.every((s) => s.id === 'abilities')" class="text-caption cc-muted q-mb-sm" data-testid="cc-pet-note">{{ pet.note }}</div>

    <q-btn-toggle
      v-if="segments.length > 1"
      v-model="segment"
      :options="segments.map((s) => ({ label: s.label, value: s.id }))"
      spread
      no-caps
      unelevated
      dark
      toggle-color="primary"
      class="q-mb-sm"
      data-testid="cc-pet-segments"
    />

    <div v-if="segment === 'stats'" data-testid="cc-pet-stats">
      <div v-if="stats.note" class="text-caption cc-muted q-mb-sm" data-testid="cc-pet-note">{{ stats.note }}</div>
      <div class="cc-statgrid">
        <div v-for="s in stats.saves" :key="s.id" class="cc-card cc-statcell text-center" data-testid="cc-pet-save">
          <div class="text-caption">{{ s.label }}</div>
          <div class="text-h6"><StatNumber :target="s" class="cc-statcard" /></div>
        </div>
      </div>
      <template v-if="stats.abilities.length">
        <div class="cc-statgrid q-mt-sm">
          <div v-for="a in stats.abilities" :key="a.id" class="cc-card cc-statcell text-center" data-testid="cc-pet-ability">
            <div class="text-caption">{{ a.label }}</div>
            <div class="text-h6">{{ a.mod }}</div>
          </div>
        </div>
      </template>
      <div v-if="stats.caption" class="text-caption cc-muted q-mt-sm">{{ stats.caption }}</div>

      <div v-if="stats.presets.length" class="row no-wrap q-col-gutter-sm q-mt-xs" data-testid="cc-pet-presets">
        <div v-for="p in stats.presets" :key="p.label" class="col">
          <div class="cc-card">
            <div class="cc-label">{{ p.label }}</div>
            <div class="text-caption">{{ p.mods.map((m) => `${m.label} ${m.mod}`).join(' · ') }}</div>
            <div class="row items-center no-wrap"><span class="col">AC</span><StatNumber :target="p.ac" /></div>
            <div class="row items-center no-wrap"><span class="col">Reflex</span><StatNumber :target="p.reflex" /></div>
            <div v-for="a in p.attacks" :key="a.label" class="row items-center no-wrap">
              <span class="col">{{ a.label }}</span><StatNumber :target="a.bonus" />
            </div>
          </div>
        </div>
      </div>

      <q-expansion-item v-if="stats.skills.length" v-bind="viewer.expand('pets:skills', false)" dark expand-separator label="Skills" class="cc-exp q-mt-sm" header-class="cc-exp-head" data-testid="cc-pet-skills">
        <div v-for="s in stats.skills" :key="s.key" class="cc-card q-mb-xs row no-wrap items-center">
          <span class="col ellipsis">{{ s.label }}</span>
          <CritcrafterRankPips v-if="s.ladder" :rank="s.ladder.find((r) => r.current)?.rank" />
          <StatNumber class="cc-bonus" :target="{ label: s.label, stat: s.stat, signed: true }" />
        </div>
      </q-expansion-item>

      <q-btn
        v-if="answerActions && petHasAnswers(pet)"
        flat
        dense
        no-caps
        color="grey-5"
        label="Clear answers for this pet"
        class="q-mt-sm"
        :disable="answerBusy"
        data-testid="cc-pet-clear-answers"
        @click="answerActions.clearPet(pet.key)"
      />

      <div v-if="stats.credit" class="text-caption cc-muted q-mt-md" data-testid="cc-pet-credit">{{ stats.credit }}</div>
    </div>

    <div v-else-if="segment === 'attacks'" data-testid="cc-pet-attacks">
      <div v-if="attacks.empty" class="text-body2 cc-muted">{{ attacks.empty }}</div>
      <div v-for="a in attacks.rows" :key="a.key" class="cc-card q-mb-xs" data-testid="cc-pet-attack">
        <div class="row no-wrap items-center">
          <div class="col" style="min-width: 0">
            <div class="text-weight-bold ellipsis">{{ a.name }}</div>
            <div v-if="a.damage" class="text-grey-5 text-caption">{{ a.damage }}</div>
          </div>
          <StatNumber v-if="a.bonus" :target="a.bonus" />
        </div>
        <CritcrafterTraitChips :traits="a.traits" />
      </div>
    </div>

    <div v-else data-testid="cc-pet-abilities">
      <div v-for="c in abilities.cards" :key="c.entry.key" class="q-mb-xs">
        <CritcrafterEntryRow :entry="c.entry" bold @open="openDetail(c.entry)" />
        <div v-if="c.tagLabel" class="text-caption cc-muted q-mb-xs">{{ c.tagLabel }}</div>
      </div>
      <div v-for="e in abilities.equipment" :key="e" class="text-body2 q-mt-sm">{{ e }}</div>
    </div>
  </div>
</template>

<style scoped>
.cc-hero {
  background: var(--q-primary);
  border-radius: 12px;
}
.cc-pet-hp {
  cursor: pointer;
}
.cc-muted {
  color: var(--q-secondary);
}
.cc-statcard {
  min-height: 0;
}
.cc-bonus {
  min-height: 0;
  font-weight: 700;
}
.cc-statgrid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.cc-statcell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
</style>
