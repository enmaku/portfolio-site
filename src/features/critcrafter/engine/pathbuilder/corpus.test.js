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

const SAMPLE = [
  ...['alchemist-01', 'animist-02', 'barbarian-03', 'barbarian-09', 'bard-04', 'champion-04', 'commander-02', 'exemplar-03', 'gunslinger-02', 'investigator-04', 'kineticist-13', 'magus-06', 'monk-02', 'psychic-01', 'ranger-03', 'rogue-03', 'runesmith-02', 'sorcerer-14', 'swashbuckler-03', 'thaumaturge-01', 'wizard-05']
    .map((name) => `pathmuncher/exports/generated/${name}.json`),
  ...['315329-magus9', '345816-guardian3', '422753-fighter5', 'jack-necromancer9'].map((name) => `pathmuncher/exports/${name}.json`),
  ...['animal-companions-mature', 'inventor-construct-modifications', 'lithrei-woeborn', 'many-pets-oracle', 'necrologist-horde', 'summoner-eidolon-level5', 'taraan-skyseeker', 'witch-familiar-perception']
    .map((name) => `pathbuilder-exports/${name}.json`),
]
const files = process.env.CRITCRAFTER_CORPUS === 'all' ? Object.keys(research) : SAMPLE

test('the committed exports read as the research results, or differ for a stated reason', async (t) => {
  for (const file of files) {
    const [status, increases] = research[file]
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
