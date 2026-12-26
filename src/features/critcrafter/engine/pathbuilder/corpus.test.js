// Every committed export against what the research solver made of it (#689, #690: research-results.json, the plan's status
// and its front-loaded increases). Where the import reads one otherwise, research-differences.json says how and why.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openSession } from '../index.js'
import { loadBundleFromDisk } from '../../editor/rules/bundleFromDisk.js'

const bundle = await loadBundleFromDisk()
const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)))
const research = json('./research-results.json')
const { exports: differences, reasons } = json('./research-differences.json')
const RESEARCH = { unique: 'legal', ambiguous: 'legal', unfinished: 'unfinished', impossible: 'illegal', unmodelled: 'illegal' }

/** The status of the skill plan alone, as the research judged it. */
const planStatus = ({ empty, short }) => (empty.some((id) => /^(skills|skill-increase)|:(increase|trained)/.test(id)) ? 'unfinished' : short.length ? 'illegal' : 'legal')

test('the committed exports read as the research results, or differ for a stated reason', async (t) => {
  for (const [file, [status, increases]] of Object.entries(research)) {
    await t.test(file, () => {
      const session = openSession({ bundle, pathbuilder: json(`../../../../../docs/critcrafter/fixtures/${file}`) })
      const report = session.importReport
      const differs = differences[file] || {}
      for (const reason of [differs.why, differs.increases]) assert.ok(!reason || reasons[reason], reason)
      assert.equal(planStatus(report), differs.plan || RESEARCH[status], 'plan status')
      const ours = session.view.plan.filter((s) => s.kind === 'skill' && s.value && s.level <= session.view.level).map((s) => s.value.toLowerCase())
      if (increases.length && !differs.increases) assert.deepEqual(ours, increases.map((x) => x.toLowerCase()), 'increases')
      // Nothing against the rules is stored.
      assert.deepEqual(session.view.plan.filter((s) => s.status === 'unmet' && session.view.character.slots[s.id]).map((s) => s.id), [])
    })
  }
})
