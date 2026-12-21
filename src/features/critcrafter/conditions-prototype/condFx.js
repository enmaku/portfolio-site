// PROTOTYPE (#666). A second visual channel for conditions: CSS effects layered on the colour, for when hues run out.
// `fxFor(ids, color)` merges the chosen effects into style objects for the pill, its label and a number.
import { reactive, watch } from 'vue'
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
export const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`
export const dark = (hex, k) => `rgb(${rgb(hex).map((v) => Math.round(v * (1 - k))).join(',')})`

/** id, label, one-line description, and which animation class (if any) it adds. */
export const EFFECTS = [
  { id: 'glow', label: 'Glow', desc: 'Soft halo in the condition colour (text-shadow, box-shadow). For light, energy or sickly auras.' },
  { id: 'blur', label: 'Blur', desc: 'Slightly out of focus (filter: blur). For hidden, concealed, blinded, stupefied.' },
  { id: 'fade', label: 'Fade', desc: 'Reduced opacity. For things that are muted, missing or barely there.' },
  { id: 'ghost', label: 'Ghost', desc: 'Hollow pill with a dashed outline, dashed underline on numbers. For hidden, invisible, undetected.' },
  { id: 'wavy', label: 'Wavy underline', desc: 'Wavy underline (text-decoration: wavy). Unsteady: sickened, clumsy, confused.' },
  { id: 'gradient', label: 'Gradient', desc: 'Colour drains away left to right. For drained, fatigued, enfeebled, wounded.' },
  { id: 'stripes', label: 'Stripes', desc: 'Diagonal stripes, like hazard tape or bonds. For grabbed, restrained, paralyzed, controlled.' },
  { id: 'dots', label: 'Speckle', desc: 'Stone-like speckle. For petrified, and maybe immobilized.' },
  { id: 'shadowdown', label: 'Drop shadow', desc: 'Hard shadow below, as if weighed down or knocked flat. For prone, encumbered, off-guard.' },
  { id: 'double', label: 'Double line', desc: 'Ring around the pill, double underline on numbers. For serious states: dying, doomed.' },
  { id: 'pressed', label: 'Pressed in', desc: 'Inset, engraved look. For immobilized, petrified, unconscious.' },
  { id: 'italic', label: 'Italic', desc: 'Slanted text. For speed or motion: quickened, fleeing.' },
  { id: 'thin', label: 'Thin weight', desc: 'Light font weight. For weakness: enfeebled, fatigued, deafened.' },
  { id: 'wide', label: 'Wide spacing', desc: 'Stretched letter-spacing. For slowed, prone.' },
  { id: 'square', label: 'Square corners', desc: 'Pill with squared corners instead of rounded.' },
  { id: 'notch', label: 'Arrow tail', desc: 'Pill ends in an arrow point (clip-path).' },
  { id: 'icon', label: 'Icon', desc: 'A small icon before the name (pills only; numbers stay plain).' },
  { id: 'pulse', label: 'Pulse (animated)', desc: 'Slow fade in and out. For dying, fascinated. Stops with reduced-motion.' },
  { id: 'flicker', label: 'Flicker (animated)', desc: 'Irregular flicker. For dazzled, stunned.' },
  { id: 'shake', label: 'Tremble (animated)', desc: 'Tiny shake. For frightened.' },
  { id: 'wobble', label: 'Wobble (animated)', desc: 'Gentle rocking. For confused, off-guard.' },
]
export const EFFECT = Object.fromEntries(EFFECTS.map((e) => [e.id, e]))

export const ICON = {
  blinded: 'visibility_off', clumsy: 'directions_walk', concealed: 'cloud', confused: 'help_outline', controlled: 'link', dazzled: 'flare',
  deafened: 'hearing_disabled', doomed: 'hourglass_bottom', drained: 'opacity', dying: 'favorite_border', encumbered: 'work',
  enfeebled: 'trending_down', fascinated: 'visibility', fatigued: 'bedtime', fleeing: 'directions_run', frightened: 'mood_bad',
  grabbed: 'pan_tool', hidden: 'hide_source', immobilized: 'anchor', invisible: 'blur_on', 'off-guard': 'report_problem',
  paralyzed: 'accessible', petrified: 'landscape', prone: 'airline_seat_flat', quickened: 'fast_forward', restrained: 'lock',
  sickened: 'sentiment_very_dissatisfied', slowed: 'slow_motion_video', stunned: 'flash_on', stupefied: 'psychology',
  unconscious: 'nightlight', undetected: 'location_off', wounded: 'healing', persistent: 'whatshot',
}

/** Per condition: the effects worth trying (shown as toggles) and the one preselected. Everything else is under More. */
export const SUGGEST = {
  blinded: { opts: ['blur', 'fade', 'icon'], pick: ['blur'] },
  clumsy: { opts: ['wavy', 'italic', 'icon'], pick: [] },
  concealed: { opts: ['blur', 'fade', 'ghost'], pick: ['ghost'] },
  confused: { opts: ['wobble', 'wavy', 'icon'], pick: [] },
  controlled: { opts: ['stripes', 'double', 'icon'], pick: [] },
  dazzled: { opts: ['glow', 'flicker', 'blur'], pick: ['glow'] },
  deafened: { opts: ['fade', 'thin', 'icon'], pick: ['fade'] },
  doomed: { opts: ['double', 'shadowdown', 'icon'], pick: ['glow'] },
  drained: { opts: ['gradient', 'fade', 'thin'], pick: ['thin'] },
  dying: { opts: ['double', 'pulse', 'glow'], pick: ['pulse', 'glow'] },
  encumbered: { opts: ['shadowdown', 'stripes', 'wide'], pick: ['shadowdown'] },
  enfeebled: { opts: ['thin', 'gradient', 'fade'], pick: ['thin'] },
  fascinated: { opts: ['glow', 'pulse', 'icon'], pick: ['glow'] },
  fatigued: { opts: ['gradient', 'fade', 'thin'], pick: ['fade', 'thin'] },
  fleeing: { opts: ['italic', 'shake', 'wide'], pick: ['italic'] },
  frightened: { opts: ['shake', 'wavy', 'glow'], pick: ['glow'] },
  grabbed: { opts: ['stripes', 'double', 'icon'], pick: ['double'] },
  hidden: { opts: ['ghost', 'blur', 'fade'], pick: ['ghost'] },
  immobilized: { opts: ['pressed', 'stripes', 'double'], pick: ['double'] },
  invisible: { opts: ['ghost', 'fade', 'blur'], pick: ['ghost', 'blur', 'fade'] },
  'off-guard': { opts: ['wobble', 'shadowdown', 'icon'], pick: [] },
  paralyzed: { opts: ['stripes', 'pressed', 'double'], pick: ['double'] },
  petrified: { opts: ['dots', 'pressed', 'stripes'], pick: ['double'] },
  prone: { opts: ['wide', 'shadowdown', 'italic'], pick: [] },
  quickened: { opts: ['italic', 'glow', 'flicker'], pick: ['glow'] },
  restrained: { opts: ['double', 'stripes', 'pressed'], pick: ['double'] },
  sickened: { opts: ['glow', 'wavy', 'gradient'], pick: ['glow'] },
  slowed: { opts: ['wide', 'fade', 'gradient'], pick: ['double'] },
  stunned: { opts: ['flicker', 'shake', 'double'], pick: ['double'] },
  stupefied: { opts: ['blur', 'wavy', 'thin'], pick: ['blur'] },
  unconscious: { opts: ['fade', 'pressed', 'icon'], pick: [] },
  undetected: { opts: ['ghost', 'fade', 'blur'], pick: ['ghost'] },
  wounded: { opts: ['gradient', 'pulse', 'double'], pick: ['pulse', 'glow'] },
  persistent: { opts: ['glow', 'pulse', 'wavy', 'icon'], pick: ['glow'] },
}

for (const v of Object.values(SUGGEST)) v.opts = [...new Set([...v.pick, ...v.opts])]

/** The chosen effects per condition, shared by the swatch grid and the sheet; kept in localStorage (PROTOTYPE key). */
const KEY = 'PROTOTYPE-critcrafter-condition-fx'
export const defaultChoice = () => Object.fromEntries(Object.entries(SUGGEST).map(([k, v]) => [k, [...v.pick]]))
let saved = null
try { saved = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { saved = null }
export const fxChoice = reactive({ ...defaultChoice(), ...(saved || {}) })
watch(fxChoice, (v) => localStorage.setItem(KEY, JSON.stringify(v)), { deep: true })

/** Merge effects into styles. Returns { pill, name, num, cls: { pill: [], num: [] }, icon }. */
export function fxFor(ids, color) {
  const pill = { background: color }
  const name = {}
  const num = {}
  const cls = { pill: [], num: [] }
  const ts = []; const bs = []; const fl = []
  const clipText = (bg) => Object.assign(num, { background: bg, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent' })
  for (const id of ids) {
    switch (id) {
      case 'glow': bs.push(`0 0 10px 2px ${rgba(color, 0.7)}`); ts.push(`0 0 6px ${color}`, `0 0 14px ${rgba(color, 0.8)}`); break
      case 'blur': fl.push('blur(0.9px)'); break
      case 'fade': pill.opacity = 0.6; num.opacity = 0.6; break
      case 'ghost': Object.assign(pill, { background: 'transparent', color, outline: `2px dashed ${color}`, outlineOffset: '-2px' }); Object.assign(num, { textDecoration: 'underline dashed', textDecorationColor: color, textUnderlineOffset: '4px' }); break
      case 'wavy': Object.assign(name, { textDecoration: 'underline wavy rgba(0,0,0,.65)', textUnderlineOffset: '3px' }); Object.assign(num, { textDecoration: 'underline wavy', textDecorationColor: color, textUnderlineOffset: '4px' }); break
      case 'gradient': pill.background = `linear-gradient(90deg, ${color} 0%, ${color} 35%, ${rgba(color, 0.3)} 100%)`; clipText(`linear-gradient(90deg, ${color} 0%, ${color} 35%, ${rgba(color, 0.35)} 100%)`); break
      case 'stripes': pill.background = `repeating-linear-gradient(45deg, ${color} 0 7px, ${dark(color, 0.22)} 7px 14px)`; clipText(`repeating-linear-gradient(45deg, ${color} 0 2px, ${rgba(color, 0.3)} 2px 4px)`); break
      case 'dots': pill.background = `radial-gradient(rgba(0,0,0,.32) 1px, transparent 1.6px) 0 0 / 6px 6px, ${color}`; clipText(`radial-gradient(rgba(0,0,0,.6) 0.7px, transparent 1.2px) 0 0 / 3px 3px, ${color}`); break
      case 'shadowdown': bs.push(`0 4px 0 ${dark(color, 0.45)}`); ts.push(`0 3px 0 ${rgba(color, 0.4)}`); break
      case 'double': bs.push('0 0 0 2px #1d1d1d', `0 0 0 4px ${color}`); Object.assign(num, { textDecoration: 'underline double', textDecorationColor: color, textUnderlineOffset: '4px' }); break
      case 'pressed': bs.push('inset 0 3px 6px rgba(0,0,0,.55)'); ts.push('0 -1px 0 rgba(0,0,0,.85)', `0 1px 0 ${rgba(color, 0.4)}`); break
      case 'italic': pill.fontStyle = 'italic'; num.fontStyle = 'italic'; break
      case 'thin': name.fontWeight = 300; num.fontWeight = 300; break
      case 'wide': name.letterSpacing = '.16em'; num.letterSpacing = '.16em'; break
      case 'square': pill.borderRadius = '4px'; break
      case 'notch': Object.assign(pill, { borderRadius: '4px', clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)', paddingRight: '10px' }); break
      // Animations are inline so any element can take them (sheet numbers have no class hook); CSS stops them for reduced motion.
      case 'pulse': pill.animation = 'ep-fx-pulse 1.8s ease-in-out infinite'; num.animation = pill.animation; break
      case 'flicker': pill.animation = 'ep-fx-flicker 1.4s steps(1, end) infinite'; num.animation = pill.animation; break
      case 'shake': pill.animation = 'ep-fx-shake .35s linear infinite'; num.animation = pill.animation; num.display = 'inline-block'; break
      case 'wobble': pill.animation = 'ep-fx-wobble 1.2s ease-in-out infinite'; num.animation = pill.animation; num.display = 'inline-block'; break
      default: break
    }
  }
  if (bs.length) pill.boxShadow = bs.join(', ')
  if (ts.length) num.textShadow = ts.join(', ')
  if (fl.length) { pill.filter = fl.join(' '); num.filter = fl.join(' ') }
  if (!num.color) num.color = color
  return { pill, name, num, cls, icon: ids.includes('icon') }
}
