// F-a11y-12 (#1028): what a tooltip explains can also be reached by keyboard and heard by a screen reader.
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

function render(component, props) {
  const app = Vue.createSSRApp(component, props)
  app.use(Quasar, { components: quasar }, { req: { headers: {} }, res: {}, _meta: {} })
  return renderToString(app)
}

const attr = (tag, name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1]

const casterHead = (issues) => compile('../spells/CasterHead.vue', {
  engine: { byKey: {} }, fmt: String, CondNum: (_, { slots }) => slots.default(), inspect() {}, state: { options: {} }, useQuasar: () => ({}), sp: {}, gs: {},
  stats: () => ({ dc: 20, atk: 10 }), issuesOf: () => issues, deletable: () => false, deleteSource() {},
  ChipBtn: compile('./ChipBtn.vue'), HitButton: compile('./HitButton.vue'),
})
const caster = { key: 'n', name: 'Necromancer', type: 'prepared', table: { label: 'Full' } }

test('the warning chip is a button named after its warnings', async () => {
  const html = await render(casterHead(['5 cantrips not prepared', 'Rank 1: 1 slot unprepared']), { c: caster })
  const chip = html.match(/<div[^>]*bg-warning[^>]*>/)[0]
  // A button with a Tab stop, which is also what the Spells list's arrow keys look for.
  assert.equal(attr(chip, 'role'), 'button')
  assert.equal(attr(chip, 'tabindex'), '0')
  assert.equal(attr(chip, 'aria-label'), '2 warnings: 5 cantrips not prepared; Rank 1: 1 slot unprepared')
  const one = await render(casterHead(['5 cantrips not prepared']), { c: caster })
  assert.equal(attr(one.match(/<div[^>]*bg-warning[^>]*>/)[0], 'aria-label'), '1 warning: 5 cantrips not prepared')
})

test('the PB badge can be focused and is named with its explanation', async () => {
  const html = await render(compile('../shell/NoPbPill.vue'), { tip: 'Left out of exports.' })
  const badge = html.match(/<div[^>]*ep-nopb[^>]*>/)[0]
  assert.equal(attr(badge, 'tabindex'), '0')
  assert.equal(attr(badge, 'role'), 'img')
  assert.equal(attr(badge, 'aria-label'), 'PB: Left out of exports.')
})
