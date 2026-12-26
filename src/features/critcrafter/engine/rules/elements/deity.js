// The element of a deity entry (see deities.js): what is asked about the deity, its divine skill, its favored weapon and the
// domains a domain feat chooses from. Which of them the character gets is for the granting feature to say: the favored weapon's
// rank is the flag it sets (Player Core, "Deity"), and the skill comes with the cleric's and champion's "Deity".
import { deityOptions, GRANTS_SKILL } from '../../deities.js'

export default {
  walk({ build, inst }) {
    build.options.close('deity:')
    build.options.close('sanctification:') // the class feature's next choice asks that none is made
    build.gain('deity', inst)
    for (const option of deityOptions(inst.entry, build.book)) build.gain(option, inst)
    inst.featured = (level) => build.inPlay(level).some((e) => GRANTS_SKILL.includes(e.entry.id))
    build.changed()
  },
  // After the elements that set the favored weapon's rank.
  priority: () => 60,
  apply({ actor, inst }) {
    const d = inst.entry.system.deity
    if (!d) return
    const sys = actor.data.system
    // The domain feats choose from these: `initialDomains` fills as their initial domain spells are had.
    sys.details.deities = { domains: [...d.domains.primary], alternateDomains: [...d.domains.alternate], initialDomains: [] }
    actor.favoredWeapons = d.weapons
    const skill = d.skill.length > 1 ? inst.selected.skill : d.skill[0]
    if (skill && inst.featured?.(actor.level)) actor.raise(`system.skills.${skill}.rank`, 1, inst, true)
    const rank = actor.data.flags.system.favoredWeaponRank
    if (!rank) return
    sys.proficiencies.attacks['deity-favored-weapon'] = { definition: ['item:deity-favored'] }
    actor.raise('system.proficiencies.attacks.deity-favored-weapon.rank', rank, inst)
  },
}
