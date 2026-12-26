// The address decides what is open: /edit the Library, /edit/<id> a character, /view/<share key> someone else's, read-only.
// This keeps the library's openId and tabs in step with the route, loads the opened character into the store, and fills in the
// hooks (nav.open, nav.home, nav.write and the rest) that the other modules call. A character waits for the rules and for the list of
// stored characters; the Library doesn't wait for the rules.
import { computed, nextTick, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { sp } from '../spells/spells.js'
import { state, view, openPreset, openSaved, writeSaved, tableNow, documentSaved, renameCharacter, changes } from '../store/index.js'
import { lib, nav, current, locked, markChanged, keepPlay, openChar, guard, read, openedToy, refresh, STORAGE_TEXT } from '../library/library.js'
import { acct } from '../account/account.js'
import { LIBRARY_PATH, editPath, viewPath } from '../library/paths.js'
import { imp, applyReport } from '../importing/imp.js'
import { rules } from '../rules/rules.js'
import { view as link, ro, isOwn, problem, setLink, editOwn } from '../viewerLink/view.js'

const entryOf = (id) => (id === 'shared' ? lib.shared : id === 'new' ? lib.draft : lib.chars.find((x) => x.id === id)) || null

export function useOpenCharacter() {
  const route = useRoute()
  const router = useRouter()
  const $q = useQuasar()

  let loading = false // the store is being filled, which is not an edit
  let going = false // the address is changed by the editor, which has already asked about unsaved changes
  let keepNext = false // the next address change keeps the editor as it is (first save, Save as copy)
  const quietly = (fn) => { loading = true; try { fn() } finally { setTimeout(() => { loading = false }, 50) } }
  function go(how, path) { going = true; return router[how](path).finally(() => { going = false }) }
  // The browser's Back button, or a link: unsaved changes are asked about first, as everywhere else.
  const ask = (to) => { if (going || !lib.openId || !lib.dirty) return true; guard(() => { lib.dirty = false; go('push', to.fullPath) }); return false }
  onBeforeRouteUpdate(ask)
  onBeforeRouteLeave(ask)

  nav.open = (id, o = {}) => {
    if (!entryOf(id)) return
    if (!lib.openTabs.includes(id)) lib.openTabs.push(id)
    lib.openId = id
    if (o.keep) keepNext = true
    go(o.replace ? 'replace' : 'push', id === 'shared' ? viewPath(link.key) : editPath(id))
  }
  nav.home = (o = {}) => {
    if (o.closed && lib.openTabs.length) { nav.open(lib.openTabs[lib.openTabs.length - 1]); return }
    lib.openId = null
    go('push', LIBRARY_PATH)
  }
  nav.notify = (message, type) => $q.notify({ message, timeout: type === 'info' ? 4000 : 2000, position: 'top', color: type === 'info' ? 'blue-grey-8' : 'grey-9', icon: { info: 'info', lock: 'lock' }[type] || 'check' })
  // Until the character is loaded the store holds something else: nothing to write.
  nav.table = () => (loaded.value ? tableNow() : null)
  nav.write = (as) => (loaded.value ? writeSaved(as) : null)
  nav.saved = (document) => {
    documentSaved(document)
    if (view.value.character.name === document.meta.name) return
    loading = true // its own name isn't an edit
    renameCharacter(document.meta.name)
    nextTick(() => { loading = false })
  }

  watch(() => route.params.shareKey, (key) => { if (key) setLink(String(key)) }, { immediate: true })
  const routeId = computed(() => (route.params.shareKey ? 'shared' : String(route.params.id || '')))

  // Counts loads, so the screens start fresh for each character.
  const loads = ref(0)
  const loaded = ref(false) // the store holds the character at this address
  let turn = 0
  async function load() {
    const mine = ++turn
    const e = entryOf(routeId.value)
    loaded.value = false
    if (!e || !rules.ready.value) return
    if (e.preset) {
      openedToy()
      quietly(() => {
        openPreset(e.preset, e.name, { reviewing: !!e.rep })
        loaded.value = true
        if (e.rep) applyReport()
      })
    } else {
      try {
        const found = await read(e.id)
        if (mine !== turn) return // another character was opened meanwhile
        if (!found) throw Object.assign(new Error('gone'), { reason: 'gone' })
        quietly(() => { openSaved(found); loaded.value = true })
      } catch (error) {
        if (mine === turn) cantOpen(e, error)
        return
      }
    }
    loads.value++
  }
  function cantOpen(e, error) {
    const why = {
      gone: 'It was deleted in another tab.', 'newer-version': 'It was saved by a newer version of CritCrafter. Reload the page, then try again.', damaged: 'Its data is damaged.', 'not-a-character': 'Its data is damaged.',
    }[error.reason] || STORAGE_TEXT[error.code]
    console.error(error)
    lib.openTabs = lib.openTabs.filter((t) => t !== e.id)
    lib.openId = null; lib.dirty = false
    go('replace', LIBRARY_PATH)
    nav.notify(`Couldn't open “${e.name}”. ${why || 'Something went wrong.'}`, 'info')
    if (error.reason === 'gone') refresh()
  }
  watch([routeId, () => lib.ready], ([id, ready]) => {
    if (!ready && id && id !== 'shared' && !entryOf(id)) return // the list isn't here yet
    lib.openId = entryOf(id) ? id : null
    if (lib.openId && !lib.openTabs.includes(id)) lib.openTabs.push(id)
    if (id && !lib.openId) go('replace', LIBRARY_PATH) // no such character here
  }, { immediate: true })
  watch([routeId, () => lib.shared?.name, () => imp.nonce, () => lib.ready], (now, before) => {
    if (loaded.value && now[3] !== before?.[3]) return // the list arrived after the character
    if (keepNext) { keepNext = false; return }
    load()
  }, { immediate: true })
  watch(rules.ready, () => { if (!loaded.value) load() })
  rules.start()

  // Your own link opens your character for editing, not a read-only view of it.
  watch([isOwn, ro], () => { if (ro.value && isOwn.value) { editOwn({ replace: true }); nav.notify('This is your character, so it opened for editing') } }, { immediate: true })
  // A cloud character can't stay open signed out. After a sign-out it closes; reached by its address, it asks for a sign-in and
  // opens again once that is done.
  watch([() => acct.ready && !!current.value && locked(current.value) && !lib.dirty, () => lib.signedIn], ([shut], [, wasIn]) => {
    if (!shut) return
    const id = lib.openId
    lib.openTabs = lib.openTabs.filter((t) => t !== id)
    lib.openId = null
    if (wasIn) nav.notify('Signed out: the cloud character was closed')
    // After the address has changed: Quasar closes any open dialog when it does.
    go('replace', LIBRARY_PATH).then(() => { if (!wasIn) openChar(id) })
  }, { immediate: true })
  // An edit: Autosave saves it, otherwise it is an unsaved change. Play is table state, kept as it happens, whatever Autosave says.
  watch(() => changes.edit, () => { if (!loading && lib.openId) markChanged() })
  watch(() => [changes.play, JSON.stringify(state.conds), JSON.stringify(sp.used)], () => { if (!loading && lib.openId && loaded.value) keepPlay() })
  watch(() => state.notice, (m) => { if (m) { $q.notify({ message: m, icon: 'backpack', timeout: 2200, position: 'top' }); state.notice = '' } })

  const isOpen = computed(() => !problem.value && !!lib.openId && !!current.value)
  const showEditor = computed(() => isOpen.value && loaded.value)
  const waiting = computed(() => (isOpen.value && !loaded.value) || (!lib.ready && !!routeId.value && !lib.openId))
  return { showEditor, waiting, loads }
}
