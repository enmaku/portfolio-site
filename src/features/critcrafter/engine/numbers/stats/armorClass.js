// Unarmored: 10 + Dexterity + unarmored defense (Player Core, "Armor Class"). Worn armor comes with the gear tickets.
export default function armorClass({ actor, attribute, proficiency }) {
  const { rank } = actor.data.system.proficiencies.defenses.unarmored
  return { key: 'ac', label: 'Armor Class', selectors: ['ac', 'dex-based', 'all'], rank, attribute: 'dex', base: [{ label: 'Base', value: 10, type: 'base' }, attribute('dex'), ...proficiency(rank, actor.rankFrom['system.proficiencies.defenses.unarmored.rank'])] }
}
