import { PHASE } from '../levels.js'

export default function details(build) {
  if (build.level === 1) build.addSlot({ id: 'details', kind: 'details', phase: PHASE.details, label: 'Name and details' })
}
