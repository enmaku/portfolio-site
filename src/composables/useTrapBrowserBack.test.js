import test from 'node:test'
import assert from 'node:assert/strict'

/** Mounts the composable against a fake history whose previous entry is `back`; returns how many entries it pushed. */
async function pushesFor(t, back) {
  const mounted = []
  t.mock.module('vue', { namedExports: { onMounted: (fn) => mounted.push(fn), onUnmounted: () => {} } })
  let pushes = 0
  let onPop = null
  globalThis.window = { addEventListener: (_, fn) => { onPop = fn }, removeEventListener: () => {} }
  globalThis.history = { state: { back, current: '/projects/critcrafter' }, pushState: () => { pushes++ } }
  t.after(() => { delete globalThis.window; delete globalThis.history })
  const { useTrapBrowserBack } = await import(`./useTrapBrowserBack.js?back=${encodeURIComponent(back)}`)
  useTrapBrowserBack()
  mounted.forEach((fn) => fn())
  onPop?.()
  return pushes
}

for (const back of ['/projects/critcrafter/edit', '/projects/critcrafter/edit/c101', '/projects/critcrafter/view/7f3ac21b']) {
  test(`arriving from ${back} leaves Back free to return there`, async (t) => {
    assert.equal(await pushesFor(t, back), 0)
  })
}

for (const back of [null, '/', '/projects/critcrafter?id=123456', '/projects/critcrafter/editorial']) {
  test(`arriving from ${back} still traps Back`, async (t) => {
    assert.equal(await pushesFor(t, back), 2)
  })
}
