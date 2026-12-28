// Damage dice added to the Strikes its selector names, or a change to their own die. Worked out for each Strike: see numbers/damageRules.js.
export default {
  apply({ actor, rule, inst }) { (actor.damageDice ??= []).push({ rule, inst }) },
}
