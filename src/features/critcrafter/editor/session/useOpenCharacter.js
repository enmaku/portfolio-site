// The address decides what is open: /edit the Library, /edit/<id> a character, /view/<share key> someone else's, read-only.
// This keeps the library's openId and tabs in step with the route, loads the opened character into the store, and fills in the
// hooks (nav.open, nav.home, nav.write and the rest) that the other modules call. A character waits for the rules and for the list of
// stored characters; the Library doesn't wait for the rules.
import { computed, nextTick, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { sp } from '../spells/spells.js'
import { state, view, openPreset, openSaved, writeSaved, tableNow, documentSaved, renameCharacter, changes, keepOpen, reopenKept } from '../store/index.js'
import { lib, nav, current, locked, markChanged, keepPlay, openChar, goHome, entryOf, isDraft, characterName, shelve, hold, unshelve, closeNow, read, openedToy, refresh, STORAGE_TEXT, opensAddress } from '../library/library.js'
import { acct } from '../account/account.js'
import { LIBRARY_PATH, editPath, viewPath } from '../library/paths.js'
import { imp, openReport, finishSave } from '../importing/imp.js'
import { rules } from '../rules/rules.js'
import { checkRelease, lockFor, isNewer } from '../release/release.js'
import { view as link, ro, isOwn, problem, setLink, editOwn } from '../viewerLink/view.js'

// A viewer link on a phone-width screen (#1058).
export const needsDesktop = ref(false)

export function useOpenCharacter() {
  const route = useRoute()
  const router = useRouter()
  const $q = useQuasar()
  watch(() => !!route.params.shareKey && $q.screen.lt.sm, (on) => { needsDesktop.value = on }, { immediate: true, flush: 'sync' })

  let loading = false // the store is being filled, which is not an edit
  let going = false // the address is changed by the editor, which has already put the character on screen away
  let keepNext = false // the next address change keeps the editor as it is (first save, Save as copy)
  const quietly = (fn) => { loading = true; try { fn() } finally { setTimeout(() => { loading = false }, 50) } }
  function go(how, path) { going = true; return router[how](path).finally(() => { going = false }) }
  // The browser's Back button, or a link: the character on screen is put away with its tab, as everywhere else.
  const leaving = (to) => {
    if (going) return true
    if (lib.busy) { goHome(); setTimeout(() => router.push(to.fullPath), 200); return false }
    shelve()
    return true
  }
  onBeforeRouteUpdate(leaving)
  onBeforeRouteLeave(leaving)
  nav.checkRelease = () => { checkRelease() }
  nav.newerRules = (document) => isNewer(document?.rules?.bundle)
  nav.keep = () => keepOpen()
  nav.resume = (memo) => reopenKept(memo)

  nav.open = (id, o = {}) => {
    if (!entryOf(id)) return
    // `keep`: what is on screen is this tab's character now (first save, Save as copy).
    if (o.keep) { keepNext = true; hold(id) } else shelve(id)
    if (!lib.openTabs.includes(id)) lib.openTabs.push(id)
    lib.openId = id
    go(o.replace ? 'replace' : 'push', id === 'shared' ? viewPath(link.key) : editPath(id))
  }
  nav.home = (o = {}) => {
    if (o.closed && lib.openTabs.length) { nav.open(lib.openTabs[lib.openTabs.length - 1]); return }
    shelve()
    lib.openId = null
    go('push', LIBRARY_PATH)
  }
  nav.notify = (message, type) => $q.notify({ message, timeout: type === 'info' ? 4000 : 2000, position: 'top', color: type === 'info' ? 'blue-grey-8' : 'grey-9', icon: { info: 'info', lock: 'lock' }[type] || 'check' })
  // Until the character is loaded the store holds something else: nothing to write.
  nav.name = () => (loaded.value ? state.ch.details.name : null)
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
    const id = routeId.value
    // A cloud row kept from last time is listed before its cloud can be read.
    if (!e || !rules.ready.value || (e.where === 'cloud' && !e.preset && !lib.cloudReady)) return
    if (id === 'shared' && link.link !== 'ok') return // still being read, or there is nothing to show
    // Signed out there is nothing to read: the watcher below closes it and asks for a sign-in.
    if (locked(e) && !e.preset && !lib.unsaved.includes(id)) return
    let back = null
    try { back = await unshelve(id) } catch (error) { if (mine === turn) cantOpen(e, error); return }
    if (mine !== turn) return // another character was opened meanwhile
    if (back) {
      quietly(() => { loaded.value = true; back() })
    } else if (id === 'shared') {
      // Worked out here, from the document in the link's share, with no table state; nothing is ever written back.
      try {
        const lock = await lockFor(e.document.rules?.bundle)
        if (mine !== turn) return
        if (lock === 'reload') { link.link = 'newer'; return }
        if (lock) lib.locks[id] = lock
        quietly(() => { openSaved({ document: e.document, table: null }); loaded.value = true })
        hold(id)
      } catch (error) {
        console.error(error)
        if (mine === turn) link.link = error.reason === 'newer-version' ? 'newer' : 'gone'
        return
      }
    } else if (e.preset) {
      openedToy()
      quietly(() => {
        openPreset(e.preset, e.name)
        loaded.value = true
      })
      hold(id)
    } else {
      try {
        const found = await read(e.id)
        if (mine !== turn) return // another character was opened meanwhile
        if (!found && !e.file) throw Object.assign(new Error('gone'), { reason: 'gone' })
        const document = e.file || found.document
        const lock = await lockFor(document.rules?.bundle)
        if (mine !== turn) return
        if (lock) lib.locks[id] = lock
        else delete lib.locks[id]
        if (lock === 'reload') { lib.dirty = false; return }
        // `file`: an opened CritCrafter file not yet saved, a new character or one replacing this one, whose table state stays.
        let upgraded = false
        quietly(() => { upgraded = openSaved(e.file ? { document: e.file, table: found?.table, variantsFromImport: e.variantsFromImport } : found); loaded.value = true })
        hold(id)
        if (e.rep) openReport()
        if (e.file && !lock) { lib.dirty = true; if (!e.rep && !(e.unprompted && isDraft(id)) && lib.openId === id) finishSave() }
        // The upgrade is an unsaved change: Autosave stores it at once.
        else if (upgraded) markChanged()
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
    closeNow(routeId.value)
    lib.openId = null
    lib.dirty = false
    go('replace', LIBRARY_PATH)
    nav.notify(`Couldn't open “${characterName(e)}”. ${why || 'Something went wrong.'}`, 'info')
    if (error.reason === 'gone') refresh()
  }
  const listed = () => lib.ready && lib.cloudReady
  watch([routeId, () => lib.ready, () => lib.cloudReady], ([id]) => {
    if (!listed() && id && id !== 'shared' && !entryOf(id)) return // the lists aren't here yet
    if (!opensAddress(id)) go('replace', LIBRARY_PATH) // no such character here: the Library shows, and says so
  }, { immediate: true })
  watch([routeId, () => imp.nonce, () => lib.ready, () => lib.cloudReady, () => (routeId.value === 'shared' ? link.link : null)], (now, before) => {
    if (loaded.value && (now[2] !== before?.[2] || now[3] !== before?.[3])) return // a list arrived after the character
    if (keepNext) { keepNext = false; return }
    load()
  }, { immediate: true })
  watch(rules.ready, () => { if (!loaded.value) load() })
  rules.start()

  // Your own link opens your character for editing, not a read-only view of it. On a phone it stays at the link.
  watch([isOwn, ro, needsDesktop], () => { if (!needsDesktop.value && ro.value && isOwn.value) { editOwn({ replace: true }); nav.notify('This is your character, so it opened for editing') } }, { immediate: true })
  // A cloud character can't stay open signed out. After a sign-out it closes; reached by its address, it asks for a sign-in and
  // opens again once that is done.
  watch([() => acct.ready && !!current.value && locked(current.value) && !lib.dirty, () => lib.signedIn], ([shut], [, wasIn]) => {
    if (!shut) return
    const id = lib.openId
    closeNow(id)
    // So do its other tabs, except those with unsaved changes.
    if (wasIn) for (const t of [...lib.openTabs]) if (!lib.unsaved.includes(t) && entryOf(t) && locked(entryOf(t))) closeNow(t)
    lib.openId = null
    if (wasIn) nav.notify('Signed out: the cloud character was closed')
    // After the address has changed: Quasar closes any open dialog when it does.
    go('replace', LIBRARY_PATH).then(() => { if (!wasIn) openChar(id) })
  }, { immediate: true })
  // An edit: Autosave saves it, otherwise it is an unsaved change. Play is table state, kept as it happens, whatever Autosave says.
  watch(() => changes.edit, () => { if (!loading && lib.openId) markChanged() })
  watch(() => [changes.play, JSON.stringify(sp.used)], () => { if (!loading && lib.openId && loaded.value) keepPlay() })
  watch(() => state.notice, (m) => { if (m) { $q.notify({ message: m, icon: 'backpack', timeout: 2200, position: 'top' }); state.notice = '' } })

  const isOpen = computed(() => !problem.value && !!lib.openId && !!current.value)
  const showEditor = computed(() => isOpen.value && loaded.value)
  const mustReload = computed(() => isOpen.value && lib.locks[lib.openId] === 'reload')
  const waiting = computed(() => (isOpen.value && !loaded.value) || (!listed() && !!routeId.value && !lib.openId))
  return { showEditor, waiting, mustReload, loads }
}
