// Ours, not Foundry's (Player Core 2, "Splinter Faith"): the four domains chosen are the deity's domains for what asks about
// them, and a spell of one on neither of the deity's lists is a rank lower (casting/focus.js).
export default {
  // After the Deity element, whose lists it replaces.
  priority: () => 61,
  apply({ actor, inst }) {
    const deities = actor.data.system.details.deities
    const chosen = [1, 2, 3, 4].map((n) => inst.selected[`splinter${n}`]).filter(Boolean)
    if (!deities || !chosen.length) return
    const listed = [...deities.domains, ...deities.alternateDomains]
    deities.outside = chosen.filter((d) => !listed.includes(d))
    deities.domains = chosen
  },
}
