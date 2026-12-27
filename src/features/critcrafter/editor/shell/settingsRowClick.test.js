// #981: a Settings row is a <label>, so the browser forwards a click on its text to the first control inside it: under
// Proficiency without level that was the Untrained −2 button. The row has to toggle its rule itself.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { RULES } from './settingsRules.js'

/** Renders the real panel with its imports faked, and returns each row's props and every change it asks for. */
async function panel({ variants = {}, ro = false } = {}) {
  const calls = []
  const deps = {
    vue: Vue,
    '../store/index.js': { state: { settingsOpen: true, abp: false, variants, variantsFromImport: [], slots: [] } },
    '../plan/variants.js': { untrained: Vue.ref(0), RULES: {}, keptPicks: () => 0, setRule: (key, on) => calls.push([key, on]) },
    './settingsRules.js': { RULES },
    '../viewerLink/view.js': { ro: Vue.ref(ro) },
    '../../licences/notices.js': { LICENCES_PATH: '/licences' },
  }
  const sfc = parse(readFileSync(new URL('./SettingsPanel.vue', import.meta.url), 'utf8')).descriptor
  const code = compileScript(sfc, { id: 'settings', inlineTemplate: true }).content
    .replace(/^import (\w+) from ['"].*\.vue['"].*$/gm, 'const $1 = { render: () => null }')
    .replace(/^import \{([^}]*)\} from ['"]([^'"]+)['"]/gm, (_, names, from) => `const {${names.replaceAll(' as ', ': ')}} = deps['${from}']`)
    .replace('export default', 'return')
  const app = Vue.createSSRApp(new Function('deps', code)(deps))
  const rows = []
  const passThrough = { inheritAttrs: false, setup: (_, { slots }) => () => slots.default?.() }
  for (const name of ['q-dialog', 'q-card', 'q-card-section', 'q-icon', 'q-btn', 'q-tooltip', 'q-separator', 'q-scroll-area', 'q-list', 'q-item-section', 'q-item-label', 'q-btn-toggle', 'q-toggle']) app.component(name, passThrough)
  app.component('q-item', { inheritAttrs: false, setup: (_, { attrs, slots }) => { rows.push(attrs); return () => slots.default?.() } })
  await renderToString(app)
  return { rows, calls }
}

// The panel's row order.
const KEYS = ['abp', 'freeArchetype', 'ancestryParagon', 'pwl', 'weightlessCoins', 'noBulk']

/** Clicks a row's text; `prevented` says the browser was stopped from forwarding it to a control in the row. */
function click(row) {
  let prevented = false
  row.onClick?.({ preventDefault: () => { prevented = true } })
  return prevented
}

test('clicking a row label toggles that rule and is not forwarded to a control inside the row', async () => {
  for (const before of [false, true]) {
    const { rows, calls } = await panel({ variants: Object.fromEntries(KEYS.filter((k) => k !== 'noBulk').map((k) => [k, before])) })
    for (const [i, key] of KEYS.entries()) {
      if (key === 'abp' || key === 'noBulk') continue
      calls.length = 0
      assert.equal(click(rows[i]), true, key)
      assert.deepEqual(calls, [[key, !before]], key)
    }
    calls.length = 0
    click(rows[0])
    click(rows[5])
    assert.deepEqual(calls, [['abp', true], ['noBulk', true]])
  }
})

test('a locked row and a read-only panel change nothing on a click', async () => {
  const locked = await panel({ variants: { noBulk: true } })
  click(locked.rows[4])
  assert.deepEqual(locked.calls, [])
  const viewer = await panel({ variants: { pwl: true }, ro: true })
  viewer.rows.forEach(click)
  assert.deepEqual(viewer.calls, [])
})
