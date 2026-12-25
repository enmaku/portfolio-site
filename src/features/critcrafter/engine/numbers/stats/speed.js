// Land Speed from the ancestry.
export default function speed({ build, actor }) {
  const ancestry = build.entries.find((e) => e.entry.category === 'ancestry')?.entry
  return { key: 'speed', label: 'Speed', selectors: ['speed', 'land-speed', 'all-speeds'], min: 0, base: [ancestry && { label: ancestry.name, value: actor.speed, type: 'base' }] }
}
