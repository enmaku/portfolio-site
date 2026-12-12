<script setup>
/**
 * CritCrafter character viewer page (/projects/critcrafter?id=<digits> or ?hero=<sot-slug>; hero wins). Thin: route state and
 * switching between landing, loading, failure and the loaded viewer. Behaviour lives in
 * src/features/critcrafter/viewer/.
 */
import { computed, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CritcrafterLanding from '../../features/critcrafter/components/CritcrafterLanding.vue'
import CritcrafterLoading from '../../features/critcrafter/components/CritcrafterLoading.vue'
import CritcrafterFailure from '../../features/critcrafter/components/CritcrafterFailure.vue'
import CritcrafterViewer from '../../features/critcrafter/components/CritcrafterViewer.vue'
import { parsePathbuilderId } from '../../features/critcrafter/viewer/pathbuilderId.js'
import { heroStoreKey, parseHeroSlug } from '../../features/critcrafter/viewer/heroSource.js'
import { PET_ANSWERS_KEY } from '../../features/critcrafter/viewer/petAnswers.js'
import { useSheetLoader } from '../../features/critcrafter/viewer/useSheetLoader.js'

const route = useRoute()
const router = useRouter()
const { phase, step, sheet, failure, load, reset, petAnswers } = useSheetLoader()
/** The Pets tab asks its questions through this (see PetsScreen). */
provide(PET_ANSWERS_KEY, petAnswers)

const urlId = computed(() => parsePathbuilderId(route.query.id))
const urlHero = computed(() => parseHeroSlug(route.query.hero))
const badUrlId = computed(
  () =>
    (route.query.hero != null && urlHero.value === null) ||
    (urlHero.value === null && route.query.id != null && urlId.value === null),
)
/** What the current URL asks to load; a hero slug wins over an id. */
const source = computed(() =>
  urlHero.value ? { hero: urlHero.value } : urlId.value ? { id: urlId.value } : null,
)
const lastSource = ref(null)
/** Table-state key: the Pathbuilder id, or `sot:<slug>` for a hero. */
const storeKey = computed(() =>
  lastSource.value?.hero ? heroStoreKey(lastSource.value.hero) : (lastSource.value?.id ?? null),
)

watch(
  () => [urlHero.value, urlId.value],
  () => {
    lastSource.value = source.value
    if (source.value) load(source.value)
    else reset()
  },
  { immediate: true },
)

/** Landing submit / Recent chip: normalised id goes into the URL, which triggers the load. */
function openId(id) {
  router.push({ path: route.path, query: { id } })
}

function tryAnother() {
  router.push({ path: route.path })
}

function retry() {
  if (lastSource.value) load(lastSource.value)
}
</script>

<template>
  <q-page class="cc-page column fit no-wrap">
    <CritcrafterLoading v-if="phase === 'loading'" :step="step" />
    <CritcrafterFailure
      v-else-if="phase === 'error'"
      :failure="failure"
      @retry="retry"
      @try-another="tryAnother"
    />
    <CritcrafterViewer v-else-if="phase === 'ready'" :sheet="sheet" :id="storeKey" />
    <CritcrafterLanding v-else :bad-id="badUrlId" @open="openId" />
  </q-page>
</template>

<style scoped>
.cc-page {
  flex: 1 1 0;
  min-height: 0 !important;
  overflow: hidden;
  background: var(--q-dark-page);
  color: rgba(255, 255, 255, 0.87);
}
</style>
