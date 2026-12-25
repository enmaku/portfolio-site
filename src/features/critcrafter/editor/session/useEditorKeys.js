// Ctrl/Cmd+S saves (a read-only character offers a copy), Ctrl/Cmd+Z and Shift+Z undo and redo, Escape closes the detail panel,
// and leaving the page with unsaved changes asks first. The list of shortcuts is a11y/shortcuts.js.
import { onBeforeUnmount, onMounted } from 'vue'
import { state, undo, redo } from '../store/index.js'
import { shortcutOf } from '../a11y/shortcuts.js'
import { lib, save } from '../library/library.js'
import { ro, isOwn, problem, askCopy } from '../viewerLink/view.js'

function saveOrCopy() {
  if (!ro.value) { if (lib.openId) save() } else if (!problem.value && !isOwn.value) askCopy()
}
function handleKey(e, onScreen) {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable
  if (e.key === 'Escape' && !typing) state.inspect = null
  const key = shortcutOf(e)
  if (!key) return
  if (key === 'save') { e.preventDefault(); if (onScreen) saveOrCopy(); return }
  // A text field keeps the browser's own undo, and an open dialog has the buttons it covers out of reach.
  if (typing || !onScreen || !lib.openId || problem.value || document.querySelector('.q-dialog--modal')) return
  e.preventDefault()
  if (key === 'undo') undo(); else redo()
}
const onLeave = (e) => { if (lib.dirty) { e.preventDefault(); e.returnValue = '' } }

/** `showEditor`: a character is on screen. While its rules still download there is nothing to save or undo. */
export function useEditorKeys(showEditor) {
  const onKey = (e) => handleKey(e, showEditor.value)
  onMounted(() => { window.addEventListener('keydown', onKey); window.addEventListener('beforeunload', onLeave) })
  onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onLeave) })
}
