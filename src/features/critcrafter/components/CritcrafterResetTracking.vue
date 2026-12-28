<script setup>
/**
 * Reset tracking (#1009): the one action that clears this character's table state, back to the
 * sheet's own numbers. Asks first (viewer/resetTracking.js holds the confirm's wording).
 */
import { useQuasar } from 'quasar'
import { useCritcrafterTableStore } from '../../../stores/critcrafterTable.js'
import { confirmResetTracking } from '../viewer/resetTracking.js'

const $q = useQuasar()
const store = useCritcrafterTableStore()

function reset() {
  confirmResetTracking({
    dialog: (opts) => $q.dialog(opts),
    reset: () => store.resetTracking(),
    notify: (message) => $q.notify({ message, icon: 'restart_alt', timeout: 2500 }),
  })
}
</script>

<template>
  <div data-testid="cc-reset-tracking">
    <div class="cc-label">Tracking</div>
    <q-btn
      unelevated
      no-caps
      dense
      icon="restart_alt"
      label="Reset tracking"
      class="cc-step cc-reset full-width"
      data-testid="cc-reset-tracking-action"
      @click="reset"
    />
  </div>
</template>

<style scoped>
/* 48px touch target, as the viewer's other rows. */
.cc-reset {
  min-height: 48px;
}
</style>
