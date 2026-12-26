// Not Foundry's: hand-authored (scripts/critcrafter-hand-authored/) for the skill increases a class feature gives in prose only, each
// for a few skills. `skills` are those, `alsoTrainedBy` adds what the entry with that tag trains (a swashbuckler's style), and `levels`
// says when they come; without it, when the entry does. build/sources/skills.js makes the slots.
export default {
  walk({ build, inst, rule }) { build.increases.push({ inst, rule }) },
}
