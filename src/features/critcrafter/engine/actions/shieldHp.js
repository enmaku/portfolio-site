// { type: 'shieldHp', uid, mode, amount, max }: damage to a shield, or its repair, up to its maximum HP. Table state.
export default function shieldHp(character, { uid, mode, amount, max }, view) {
  const item = view.gear.find((g) => g.uid === uid)
  if (item?.kind !== 'shield') return { character }
  const n = Math.max(0, Math.trunc(amount) || 0)
  const damage = Math.min(max, Math.max(0, item.shieldDamage + (mode === 'repair' ? -n : n)))
  if (damage === item.shieldDamage) return { character }
  const table = { ...character.table, shields: { ...character.table.shields, [uid]: damage } }
  return { character: { ...character, table }, label: `${mode === 'repair' ? 'Repaired' : 'Damaged'} ${item.nickname || item.name} by ${n}` }
}
