// #666 tweak: one colour per condition, themed where there is an obvious theme (sickened bilious yellow-green, not a
// healthy green that reads as a buff; frightened violet,
// fire orange-red ...). Persistent damage takes its damage type's colour. Placeholder palette, not a design system.
// #1017: a colour that glows behind a number (condFx's glow) is also that number's background, so the four glow colours
// that the sheet turns numbers with (dazzled, fascinated, frightened, sickened) are a step lighter than the rest.
export const COND_COLOR = {
  // reds and pinks, spread by lightness and hue
  cursebound: '#b39ddb', dying: '#ff5252', wounded: '#ffa726', drained: '#f06292', stupefied: '#ea80fc', confused: '#f8bbd0', fleeing: '#ffcc80',
  // oranges and yellows
  'off-guard': '#f4511e', clumsy: '#ffd54f', dazzled: '#fff59d', sickened: '#ccd650',
  // browns and stones
  enfeebled: '#d4a373', prone: '#a1887f', encumbered: '#d7ccc8',
  // greens and teals
  quickened: '#81c784', grabbed: '#4db6ac', restrained: '#80cbc4', fascinated: '#7fdfeb', immobilized: '#b2ebf2',
  // blues and violets
  slowed: '#42a5f5', stunned: '#5c7cfa', blinded: '#8c9eff', paralyzed: '#a58ee0', frightened: '#dcc8ff', doomed: '#9fa8da', controlled: '#ce93d8',
  // greys
  fatigued: '#a79bc2', deafened: '#90a4ae', unconscious: '#b0bec5', petrified: '#bdbdbd', concealed: '#78909c', hidden: '#9e9e9e',
  invisible: '#e1f5fe', undetected: '#cfd8dc', unnoticed: '#cfd8dc', observed: '#e0e0e0',
  // attitudes
  helpful: '#a5d6a7', friendly: '#c5e1a5', indifferent: '#eeeeee', unfriendly: '#ffccbc', hostile: '#ef9a9a',
}
export const DAMAGE_COLOR = {
  bleed: '#ff5252', fire: '#ff7043', acid: '#cddc39', cold: '#4fc3f7', electricity: '#ffee58', poison: '#aab33a', mental: '#ce93d8',
  spirit: '#9fa8da', vitality: '#fff176', void: '#9575cd', piercing: '#b0bec5', slashing: '#cfd8dc', bludgeoning: '#bcaaa4',
}
/** Pill text is always near-black: the palette is light enough that black reads on every pill. */
export const onColor = () => '#1b1b1b'
/** Colour of an applied (or implied) condition. */
export function condColor(c) {
  if (c.id === 'persistent') return DAMAGE_COLOR[(c.detail || '').split(' ').pop()] || '#bf360c'
  return COND_COLOR[c.id] || '#546e7a'
}
