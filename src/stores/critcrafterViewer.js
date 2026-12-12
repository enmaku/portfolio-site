import { acceptHMRUpdate, defineStore } from 'pinia'

/**
 * CritCrafter viewer state for the open character: which tab is showing, which pet and pet segment are
 * selected, and which expansion items are open. Persisted per character id (the Pathbuilder id, or
 * `sot:<slug>` for a hero) by pinia-plugin-persistedstate, so a refresh lands where you were.
 * Table tracking (HP, slots...) lives in critcrafterTable; pet answers have their own storage.
 */
export const useCritcrafterViewerStore = defineStore('critcrafterViewer', {
  state: () => ({
    /** The character the viewer is showing; not persisted. */
    id: /** @type {string | null} */ (null),
    /** @type {Record<string, { tab?: string, petKey?: string | null, petSegment?: string, open?: Record<string, boolean> }>} */
    byId: {},
  }),

  getters: {
    current: (s) => (s.id ? (s.byId[s.id] ?? {}) : {}),
    tab() {
      return this.current.tab ?? 'stats'
    },
    petKey() {
      return this.current.petKey ?? null
    },
    petSegment() {
      return this.current.petSegment ?? 'stats'
    },
  },

  actions: {
    /** Switch to a character; its stored state (if any) becomes current. */
    open(id) {
      this.id = String(id)
    },
    _patch(patch) {
      if (!this.id) return
      this.byId[this.id] = { ...this.byId[this.id], ...patch }
    },
    setTab(tab) {
      this._patch({ tab })
    },
    setPetKey(petKey) {
      this._patch({ petKey })
    },
    setPetSegment(petSegment) {
      this._patch({ petSegment })
    },
    isOpen(key, fallback = false) {
      return this.current.open?.[key] ?? fallback
    },
    setOpen(key, value) {
      this._patch({ open: { ...this.current.open, [key]: !!value } })
    },
    /**
     * `v-bind` object for a `q-expansion-item`: it starts at `fallback` and remembers the user's toggles.
     * @param {string} key Unique within the character, e.g. `gear:weapons`.
     * @param {boolean} [fallback]
     */
    expand(key, fallback = false) {
      return { modelValue: this.isOpen(key, fallback), 'onUpdate:modelValue': (v) => this.setOpen(key, v) }
    },
  },

  persist: {
    key: 'critcrafter-viewer',
    pick: ['byId'],
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useCritcrafterViewerStore, import.meta.hot))
}
