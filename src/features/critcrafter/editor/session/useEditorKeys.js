// Escape closes the detail panel, Ctrl/Cmd+S saves (a read-only character offers a copy), and leaving the page with unsaved
// changes asks first.
import { onBeforeUnmount, onMounted } from 'vue'
import { state } from '../store/index.js'
import { lib, save } from '../library/library.js'
import { ro, isOwn, problem, askCopy } from '../viewerLink/view.js'

function handleKey(e, canSave) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return
  if (e.key === 'Escape') state.inspect = null
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    if (!canSave) return
    if (!ro.value) { if (lib.openId) save() } else if (!problem.value && !isOwn.value) askCopy()
  }
}
const onLeave = (e) => { if (lib.dirty) { e.preventDefault(); e.returnValue = '' } }

/** `showEditor`: a character is on screen. While its rules still download there is nothing to save. */
export function useEditorKeys(showEditor) {
  const onKey = (e) => handleKey(e, showEditor.value)
  onMounted(() => { window.addEventListener('keydown', onKey); window.addEventListener('beforeunload', onLeave) })
  onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onLeave) })
}
