// #666: a second visual channel for conditions: CSS effects layered on the colour, for when hues run out.
// `fxFor(ids, color)` merges a condition's effects into style objects for the pill, its label and a number.
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`
const dark = (hex, k) => `rgb(${rgb(hex).map((v) => Math.round(v * (1 - k))).join(',')})`

/** The effects each condition has. */
export const FX = {
  blinded: ['blur'],
  clumsy: [],
  concealed: ['ghost'],
  confused: [],
  controlled: [],
  dazzled: ['glow'],
  deafened: ['fade'],
  doomed: ['glow'],
  drained: ['thin'],
  dying: ['pulse', 'glow'],
  encumbered: ['shadowdown'],
  enfeebled: ['thin'],
  fascinated: ['glow'],
  fatigued: ['fade', 'thin'],
  fleeing: ['italic'],
  frightened: ['glow'],
  grabbed: ['double'],
  hidden: ['ghost'],
  immobilized: ['double'],
  invisible: ['ghost', 'blur', 'fade'],
  'off-guard': [],
  paralyzed: ['double'],
  petrified: ['double'],
  prone: [],
  quickened: ['glow'],
  restrained: ['double'],
  sickened: ['glow'],
  slowed: ['double'],
  stunned: ['double'],
  stupefied: ['blur'],
  unconscious: [],
  undetected: ['ghost'],
  wounded: ['pulse', 'glow'],
  persistent: ['glow'],
}

/** Merge effects into styles: { pill, name, num }. */
export function fxFor(ids, color) {
  const pill = { background: color }
  const name = {}
  const num = {}
  const ts = []; const bs = []; const fl = []
  for (const id of ids) {
    switch (id) {
      case 'glow': bs.push(`0 0 10px 2px ${rgba(color, 0.7)}`); ts.push(`0 0 6px ${color}`, `0 0 14px ${rgba(color, 0.8)}`); break
      case 'blur': fl.push('blur(0.9px)'); break
      // The pill's colour only: faded text, and a faded number, are too faint to read.
      case 'fade': pill.background = rgba(color, 0.75); break
      case 'ghost': Object.assign(pill, { background: 'transparent', color, outline: `2px dashed ${color}`, outlineOffset: '-2px' }); Object.assign(num, { textDecoration: 'underline dashed', textDecorationColor: color, textUnderlineOffset: '4px' }); break
      case 'shadowdown': bs.push(`0 4px 0 ${dark(color, 0.45)}`); ts.push(`0 3px 0 ${rgba(color, 0.4)}`); break
      case 'double': bs.push('0 0 0 2px #1d1d1d', `0 0 0 4px ${color}`); Object.assign(num, { textDecoration: 'underline double', textDecorationColor: color, textUnderlineOffset: '4px' }); break
      case 'italic': pill.fontStyle = 'italic'; num.fontStyle = 'italic'; break
      case 'thin': name.fontWeight = 300; num.fontWeight = 300; break
      // Animations are inline so any element can take them (sheet numbers have no class hook); CSS stops them for reduced motion.
      case 'pulse': pill.animation = 'ep-fx-pulse 1.8s ease-in-out infinite'; num.animation = pill.animation; break
      default: break
    }
  }
  if (bs.length) pill.boxShadow = bs.join(', ')
  if (ts.length) num.textShadow = ts.join(', ')
  if (fl.length) { pill.filter = fl.join(' '); num.filter = fl.join(' ') }
  if (!num.color) num.color = color
  return { pill, name, num }
}
