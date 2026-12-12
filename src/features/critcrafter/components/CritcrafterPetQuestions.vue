<script setup>
/**
 * "Your choices" list for one pet and the bottom sheet that asks one question (spec #653, prototype variant C).
 * Generic: it renders the sheet's `questions[]` and hands answers to the page through the injected actions;
 * it knows no rules about which choices exist. Logic worth testing lives in viewer/petsModel.js.
 */
import { computed, inject, ref, watch } from 'vue'
import { PET_ANSWERS_KEY } from '../viewer/petAnswers.js'
import { petChoiceRows, toggleDraft } from '../viewer/petsModel.js'

const props = defineProps({ pet: { type: Object, required: true } })
const actions = inject(PET_ANSWERS_KEY, null)

const rows = computed(() => petChoiceRows(props.pet))
const unanswered = computed(() => rows.value.filter((r) => !r.answered).length)
// Open while there are choices to make, closed once there are none; the user can still toggle it by hand.
const expanded = ref(unanswered.value > 0)
watch(() => unanswered.value > 0, (pending) => {
  expanded.value = pending
})
const openId = ref(null)
const open = computed({
  get: () => openId.value !== null,
  set: (v) => {
    if (!v) openId.value = null
  },
})
const question = computed(() => props.pet.questions?.find((q) => q.id === openId.value) ?? null)
const draft = ref([])
const busy = computed(() => actions?.answering?.value === true)

function ask(id) {
  const q = props.pet.questions.find((x) => x.id === id)
  draft.value = Array.isArray(q.answer) ? [...q.answer] : []
  openId.value = id
}

async function save(value) {
  const q = question.value
  openId.value = null
  await actions?.answer(props.pet.key, props.pet.answerId, q.path, value)
}
const applyDraft = () => save(question.value.options.map((o) => o.value).filter((v) => draft.value.includes(v)))
async function clear() {
  const path = question.value.path
  openId.value = null
  await actions?.clearAnswer(props.pet.key, path)
}
</script>

<template>
  <q-expansion-item
    v-if="rows.length && actions"
    v-model="expanded"
    dark
    expand-separator
    label="Your choices"
    :caption="unanswered ? `${unanswered} not answered` : 'All answered'"
    class="cc-exp q-mb-sm"
    header-class="cc-exp-head"
    data-testid="cc-pet-choices"
  >
    <div class="cc-card">
      <div
        v-for="r in rows"
        :key="r.id"
        class="cc-choice row no-wrap items-center"
        role="button"
        tabindex="0"
        data-testid="cc-pet-choice"
        @click="!busy && ask(r.id)"
        @keydown.enter="!busy && ask(r.id)"
      >
        <span class="col ellipsis">{{ r.label }}</span>
        <q-icon v-if="r.check" name="check_circle" color="positive" size="20px" class="q-mr-xs" />
        <span v-if="r.answered && !r.check" class="cc-answer ellipsis">{{ r.text }}</span>
        <span v-else-if="!r.answered" class="cc-unanswered">Not answered</span>
        <q-icon name="chevron_right" size="20px" />
      </div>
    </div>
  </q-expansion-item>

  <q-dialog v-model="open" position="bottom">
    <q-card v-if="question" dark class="cc-qsheet" data-testid="cc-pet-question">
      <q-card-section class="q-pb-none">
        <div class="text-subtitle1">{{ question.prompt }}</div>
        <div v-if="question.type === 'pickN'" class="text-caption cc-muted">Pick exactly {{ question.pick }} ({{ draft.length }} chosen)</div>
      </q-card-section>
      <q-card-section class="column q-gutter-y-sm">
        <template v-if="question.type === 'pickN'">
          <div class="cc-grid">
            <q-btn
              v-for="o in question.options"
              :key="o.value"
              :outline="!draft.includes(o.value)"
              :unelevated="draft.includes(o.value)"
              :color="draft.includes(o.value) ? 'primary' : 'grey-5'"
              no-caps
              :label="o.label"
              data-testid="cc-pet-option"
              @click="draft = toggleDraft(draft, o.value, question.pick)"
            />
          </div>
          <q-btn color="primary" unelevated no-caps label="Apply" :disable="busy || draft.length !== question.pick" data-testid="cc-pet-apply" @click="applyDraft" />
        </template>
        <template v-else>
          <q-btn
            v-for="o in question.options"
            :key="o.value"
            :color="question.answer === o.value ? 'primary' : 'grey-5'"
            :outline="question.answer !== o.value"
            :unelevated="question.answer === o.value"
            no-caps
            data-testid="cc-pet-option"
            :disable="busy"
            @click="save(o.value)"
          >
            <div class="column items-center">
              <span>{{ o.label }}</span>
              <span v-if="o.hint" class="text-caption">{{ o.hint }}</span>
            </div>
          </q-btn>
        </template>
        <div class="row q-gutter-sm">
          <q-btn v-if="question.answer != null" flat no-caps color="negative" label="Clear" :disable="busy" data-testid="cc-pet-clear" @click="clear" />
          <q-space />
          <q-btn flat no-caps :label="question.answer != null || question.type === 'pickN' ? 'Cancel' : 'Skip'" @click="openId = null" />
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.cc-choice {
  min-height: 44px;
  cursor: pointer;
  gap: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.cc-choice:first-of-type {
  border-top: 0;
}
.cc-unanswered {
  color: #ffb300;
}
.cc-answer {
  max-width: 55%;
  color: rgba(255, 255, 255, 0.7);
}
.cc-muted {
  color: var(--q-secondary);
}
.cc-qsheet {
  width: 100%;
  max-width: 480px;
  border-radius: 16px 16px 0 0;
}
.cc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
</style>
