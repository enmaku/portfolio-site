// The address decides what is open: /edit the Library, /edit/<id> a character, /view/<share key> someone else's, read-only.
// This keeps the library's openId and tabs in step with the route, loads the opened character into the store, and fills in the
// navigation hooks (nav.open, nav.home and the rest) that the other modules call. A character waits for the rules; the Library
// doesn't.
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { state, openPreset, renameCharacter } from '../store/index.js'
import { charName } from '../plan/details.js'
import { lib, nav, current, locked, markChanged, openChar } from '../library/library.js'
import { acct } from '../account/account.js'
import { LIBRARY_PATH, editPath, viewPath } from '../library/paths.js'
import { imp, applyReport } from '../importing/imp.js'
import { rules } from '../rules/rules.js'
import { view, ro, isOwn, problem, setLink, editOwn } from '../viewerLink/view.js'

const entryOf = (id) => (id === 'shared' ? lib.shared : id === 'new' ? lib.draft : lib.chars.find((x) => x.id === id)) || null

export function useOpenCharacter() {
  const route = useRoute()
  const router = useRouter()
  const $q = useQuasar()

  let loading = false // the store is being filled, which is not an edit
  let keepNext = false // the next address change keeps the editor as it is (first save, Save as copy)
  const quietly = (fn) => { loading = true; fn(); setTimeout(() => { loading = false }, 50) }

  nav.open = (id, o = {}) => {
    if (!entryOf(id)) return
    if (!lib.openTabs.includes(id)) lib.openTabs.push(id)
    lib.openId = id
    if (o.keep) keepNext = true
    router[o.replace ? 'replace' : 'push'](id === 'shared' ? viewPath(view.key) : editPath(id))
  }
  nav.home = (o = {}) => {
    if (o.closed && lib.openTabs.length) { nav.open(lib.openTabs[lib.openTabs.length - 1]); return }
    lib.openId = null
    router.push(LIBRARY_PATH)
  }
  nav.notify = (message, type) => $q.notify({ message, timeout: type === 'info' ? 4000 : 2000, position: 'top', color: type === 'info' ? 'blue-grey-8' : 'grey-9', icon: { info: 'info', lock: 'lock' }[type] || 'check' })
  nav.rename = (n) => quietly(() => renameCharacter(n))
  // Until the character is loaded the store holds something else, so its own entry answers.
  nav.meta = () => (!loaded.value && current.value) ? { name: current.value.name, level: current.value.level } : ({ name: charName() === 'Unnamed character' ? '' : charName(), level: state.level })

  watch(() => route.params.shareKey, (key) => { if (key) setLink(String(key)) }, { immediate: true })
  const routeId = computed(() => (route.params.shareKey ? 'shared' : String(route.params.id || '')))

  // Counts loads, so the screens start fresh for each character.
  const loads = ref(0)
  const loaded = ref(false) // the store holds the character at this address
  function load() {
    const e = entryOf(routeId.value)
    loaded.value = !e || rules.ready.value
    if (!loaded.value) return
    quietly(() => {
      openPreset(e.preset || 'new', e.name, { reviewing: !!e.rep })
      if (e.rep) applyReport()
    })
    loads.value++
  }
  watch(routeId, (id) => {
    lib.openId = entryOf(id) ? id : null
    if (lib.openId && !lib.openTabs.includes(id)) lib.openTabs.push(id)
    if (id && !lib.openId) router.replace(LIBRARY_PATH) // no such character here
  }, { immediate: true })
  watch([routeId, () => lib.shared?.name, () => imp.nonce], () => { if (keepNext) { keepNext = false; return } load() }, { immediate: true })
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
    router.replace(LIBRARY_PATH).then(() => { if (!wasIn) openChar(id) })
  }, { immediate: true })
  // Any edit or table-state change: Autosave saves it, otherwise it is an unsaved change.
  watch(() => [state.history.length, state.future.length, state.hpCur, state.hpTemp, JSON.stringify(state.conds)], () => { if (!loading && lib.openId) markChanged() })
  watch(() => state.notice, (m) => { if (m) { $q.notify({ message: m, icon: 'backpack', timeout: 2200, position: 'top' }); state.notice = '' } })

  const isOpen = computed(() => !problem.value && !!lib.openId && !!current.value)
  const showEditor = computed(() => isOpen.value && loaded.value)
  const waiting = computed(() => isOpen.value && !loaded.value)
  return { showEditor, waiting, loads }
}
