/** Pack documents and helpers shared by the rules bundle tests. */
import { buildRulesBundle } from './critcrafter-bundle-lib.mjs'

export const SHA = 'a'.repeat(40)
export const CORE = { license: 'ORC', remaster: true, title: 'Pathfinder Player Core' }

/** A pack document as the ingest reads it from the Foundry clone. */
export function doc(pack, slug, { name = slug, type = 'feat', publication = CORE, dir = pack, system = {}, ...top } = {}) {
  return {
    pack,
    slug,
    relPath: `${dir}/${slug}.json`,
    json: {
      _id: `id-${slug}`,
      name,
      type,
      img: 'systems/pf2e/icons/x.webp',
      ...top,
      system: {
        description: { value: `<p>${name} text.</p>` },
        publication,
        rules: [],
        traits: { rarity: 'common', value: [] },
        ...system,
      },
    },
  }
}

export const build = (docs, over = {}) => buildRulesBundle({ docs, sha: SHA, ...over })
export const entriesOf = (bundle) => bundle.files.flatMap((f) => JSON.parse(f.content).entries)
export const entryOf = (bundle, id) => entriesOf(bundle).find((e) => e.id === id)
