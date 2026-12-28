import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import { renderToString } from 'vue/server-renderer'

const require = createRequire(import.meta.url)
const { Quasar, ...quasar } = require('quasar/dist/quasar.server.prod.js')

// The tab with its store and rules text stubbed: what is under test is the markup Quasar makes of it.
async function render(list) {
  const { descriptor } = parse(readFileSync(new URL('./ActionsTab.vue', import.meta.url), 'utf8'))
  const code = compileScript(descriptor, { id: 'actions-tab', inlineTemplate: true }).content
    .replace(/^import \{([^}]*)\} from ['"]vue['"];?$/gm, (_, names) => `const {${names.replace(/ as /g, ': ')}} = Vue`)
    .replace(/^import .*$/gm, '')
    .replace('export default', 'return')
  const component = new Function('Vue', 'e', 'view', 'activities', 'ReadButton', code)(
    Vue, { basic: [] }, Vue.ref({ sheet: {} }), () => list, {},
  )
  const app = Vue.createSSRApp(component)
  app.use(Quasar, { components: quasar }, { req: { headers: {} }, res: {}, _meta: {} })
  return renderToString(app)
}

const attr = (tag, name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1]

test('each action row is named after its action, with its expanded state, inside a list item', async () => {
  const html = await render([
    { id: 'a', name: 'Act Together', from: 'Class', cost: '1 action', text: '' },
    { id: 'g', name: 'Glider Form', from: 'Feat', cost: 'reaction', text: '' },
  ])
  const rows = html.match(/<div[^>]* role="button"[^>]*>/g)
  // The name holds every visible word in order (WCAG 2.5.3).
  assert.deepEqual(rows.map((r) => attr(r, 'aria-label')), ['Act Together, Class, 1 action', 'Glider Form, Feat, reaction'])
  assert.deepEqual(rows.map((r) => attr(r, 'aria-expanded')), ['false', 'false'])
  // A list may only hold list items.
  assert.equal(html.match(/<div[^>]*q-expansion-item [^>]*role="listitem"/g)?.length, 2)
})
