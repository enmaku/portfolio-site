// Escape closes the detail panel, Ctrl/Cmd+S saves (a read-only character offers a copy), and leaving the page with unsaved
// changes asks first.
import { onBeforeUnmount, onMounted } from 'vue'
import { state } from '../store/index.js'
import { lib, save } from '../library/library.js'
import { ro, isOwn, problem, askCopy } from '../viewerLink/view.js'

function onKey(e) {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return
  if (e.key === 'Escape') state.inspect = null
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    if (!ro.value) { if (lib.openId) save() } else if (!problem.value && !isOwn.value) askCopy()
  }
}
const onLeave = (e) => { if (lib.dirty) { e.preventDefault(); e.returnValue = '' } }

export function useEditorKeys() {
  onMounted(() => { window.addEventListener('keydown', onKey); window.addEventListener('beforeunload', onLeave) })
  onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onLeave) })
}
