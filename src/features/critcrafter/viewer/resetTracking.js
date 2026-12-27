/**
 * Reset tracking: the spec's one action that clears a character's table state (SPEC "Table tracking",
 * #1009). Split from its button so the confirm — the part that makes a destructive action safe — is
 * readable and testable without a browser. The store action it confirms is `resetTracking`.
 *
 * Wording uses the domain terms: "character", "table state"; never "hero".
 */
export const RESET_TRACKING = {
  title: 'Reset tracking?',
  message:
    "Clear this character's table state: HP, temp HP, shield hit points, spell slots, focus, consumables, what is worn or held, and pets' tracked HP. The sheet's own numbers come back.",
  ok: 'Reset tracking',
  cancel: 'Cancel',
  done: 'Tracking reset',
}

/**
 * Ask, then clear. `dialog(opts)` is Quasar's `$q.dialog`, `reset()` the store action, `notify(text)`
 * a toast; all three are injected so the flow runs outside a component.
 */
export function confirmResetTracking({ dialog, reset, notify }) {
  return dialog({
    title: RESET_TRACKING.title,
    message: RESET_TRACKING.message,
    cancel: RESET_TRACKING.cancel,
    ok: { label: RESET_TRACKING.ok, color: 'negative', flat: true },
    focus: 'cancel',
    dark: true,
  }).onOk(() => {
    reset()
    notify(RESET_TRACKING.done)
  })
}
