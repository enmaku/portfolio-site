// Land Speed from the ancestry, less what armor and a heavy shield take.
export default function speed({ build, actor, armor, shield }) {
  const ancestry = build.entries.find((e) => e.entry.category === 'ancestry')?.entry
  return { key: 'speed', label: 'Speed', selectors: ['speed', 'land-speed', 'all-speeds'], min: 0, base: [ancestry && { label: ancestry.name, value: actor.speed, type: 'base' }, ...[armor, shield].map((x) => x?.speedPenalty && { label: x.name, value: x.speedPenalty, type: 'untyped' })] }
}
