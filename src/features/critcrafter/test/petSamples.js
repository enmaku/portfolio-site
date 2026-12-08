// Loader for the hand-built sample pet sheets in ../fixtures/pets. They are written by hand,
// never regenerated from Pathbuilder exports (see docs/critcrafter/fixtures/README.md).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const PET_SAMPLES_DIR = path.join(here, '../fixtures/pets')

export const PET_KINDS = [
  'familiar',
  'animalCompanion',
  'eidolon',
  'construct',
  'follower',
  'swarm',
  'horde',
]

export function petSampleFile(kind) {
  return path.join(PET_SAMPLES_DIR, `sample-${kind}.sheet.json`)
}

export function loadPetSample(kind) {
  return JSON.parse(fs.readFileSync(petSampleFile(kind), 'utf8'))
}
