/** Automated WCAG 2.2 level A and AA checks (#808): axe-core, injected into the page, judged on the screen at rest. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
// Reflow to phone width is the spec's one accepted exception; no rule here measures it.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']

/** Every violation axe finds, as `rule: selector :: what is wrong [text] [label]`, so a failure names the control. */
export async function violations(page) {
  await page.addScriptTag({ content: AXE })
  return page.evaluate(async (tags) => {
    const out = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })
    return out.violations.flatMap((v) => v.nodes.map((n) => {
      const el = document.querySelector(n.target[0])
      return `${v.id} (${v.impact}): ${n.target.join(' ')} :: ${String(n.failureSummary).replace(/\s+/g, ' ').slice(0, 300)} [text "${String(el?.innerText).replace(/\s+/g, ' ').slice(0, 80)}"] [label "${el?.getAttribute('aria-label') || ''}"]`
    }))
  }, TAGS)
}

/**
 * An ending transition leaves the screen wrong: two tab panels are on it at once, and a dialog is still scaling up from 20%,
 * which reads as a 7px target. Wait for it to finish, then judge the screen at rest.
 */
export async function audit(page, where) {
  await page.waitForFunction(() => !document.querySelector('[class*="q-transition--"]'))
  assert.deepEqual(await violations(page), [], `${where} has accessibility problems`)
}
