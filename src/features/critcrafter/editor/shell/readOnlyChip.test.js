// F-sharing-51 (#975): what Read-only means can be reached by keyboard and heard by a screen reader.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import { renderToString } from 'vue/server-renderer'

const require = createRequire(import.meta.url)
const { Quasar, ...quasar } = require('quasar/dist/quasar.server.prod.js')

function compile(path, scope = {}) {
  const { descriptor } = parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
  const code = compileScript(descriptor, { id: path, inlineTemplate: true }).content
    .replace(/^import \{([^}]*)\} from ['"]vue['"];?$/gm, (_, names) => `const {${names.replace(/ as /g, ': ')}} = Vue`)
    .replace(/^import .*$/gm, '')
    .replace('export default', 'return')
  return new Function('Vue', ...Object.keys(scope), code)(Vue, ...Object.values(scope))
}

const Stub = { render: () => null }
const TopBar = compile('./TopBar.vue', {
  state: { level: 1, history: [], future: [], conds: { self: [] } }, engine: {}, undo() {}, redo() {},
  todos: { value: [] }, issues: { value: [] }, petTodos: { value: [] }, lib: { openId: 'shared', locks: {} },
  charName: () => 'Ezren', clearConds() {}, ro: Vue.ref(true), SaveButton: Stub, RulesUpdated: Stub,
  SettingsPanel: Stub, CondStrip: Stub, CopyButton: Stub, ChipBtn: compile('../a11y/ChipBtn.vue'),
})

test('the Read-only chip is a button named with its explanation', async () => {
  const app = Vue.createSSRApp(TopBar)
  // QHeader needs a QLayout around it; a plain wrapper is enough here.
  const QHeader = { render() { return Vue.h('header', this.$slots.default()) } }
  app.use(Quasar, { components: { ...quasar, QHeader } }, { req: { headers: {} }, res: {}, _meta: {} })
  const chip = (await renderToString(app)).match(/<div[^>]*q-chip[^>]*>/)[0]
  const attr = (name) => chip.match(new RegExp(` ${name}="([^"]*)"`))?.[1]
  assert.equal(attr('role'), 'button')
  assert.equal(attr('tabindex'), '0')
  assert.equal(attr('aria-label'), 'Read-only: HP, conditions and slots you change here are gone when you close the tab.')
})
