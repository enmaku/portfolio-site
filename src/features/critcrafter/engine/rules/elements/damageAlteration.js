// A change to the dice or the type of a Strike's damage. Worked out for each Strike: see numbers/damageRules.js.
export default {
  apply({ actor, rule, inst }) { (actor.damageAlterations ??= []).push({ rule, inst }) },
}
