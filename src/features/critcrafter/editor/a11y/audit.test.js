// Reads every template of the editor and fails on a control the keyboard can't reach or a screen reader can't name (#713, #727).
// The patterns it asks for are described in roving.js, HitButton.vue and ChipBtn.vue. What only a browser can tell (contrast, focus
// order) belongs to the browser suite (#808).
import test from 'node:test'
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from '@vue/compiler-dom'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const ELEMENT = 1
const TEXT = 2
const INTERPOLATION = 5

const attr = (n, name) => n.props.find((p) => (p.type === 6 ? p.name === name : p.name === 'bind' && p.arg?.content === name))
const has = (n, ...names) => names.some((x) => attr(n, x))
const value = (n, name) => { const a = attr(n, name); return a?.type === 6 ? a.value?.content : a?.exp?.content }
const onClick = (n) => n.props.some((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'click' && p.exp)
// An `inert` part is only a picture (the toggle drawn on a checkbox menu entry).
const kids = (n) => (n.children || []).filter((c) => c.type === ELEMENT && !c.props.some((p) => p.type === 6 && p.name === 'inert'))
const inside = (n) => kids(n).flatMap((c) => [c, ...inside(c)])

// Elements with a role, a Tab stop and Enter/Space of their own. PascalCase components are checked in their own file.
const REAL = new Set(['button', 'a', 'input', 'q-btn', 'q-btn-dropdown', 'q-item', 'q-tab', 'q-toggle', 'q-checkbox', 'q-radio', 'q-input', 'q-select'])
const CONTROLS = new Set([...REAL, 'q-btn-toggle', 'HitButton', 'ChipBtn', 'EquipToggle', 'GripHands', 'RowMenu', 'RuneMenu', 'RowActions', 'TickBtn', 'GearMarks', 'EquipControls', 'RuneChips', 'CritcrafterUsageBoxes'])
CONTROLS.delete('q-item')
const FIELDS = new Set(['q-input', 'q-select', 'q-toggle', 'q-checkbox', 'q-radio', 'q-btn-toggle'])
const isComponent = (n) => /^[A-Z]/.test(n.tag)
const hidden = (n) => value(n, 'aria-hidden') === 'true'
/** Visible words inside a control: its accessible name when it has no label. Tooltips, menus and icons don't count. */
const words = (n) => (n.children || []).some((c) => (c.type === TEXT ? !!c.content.trim() : c.type === INTERPOLATION ? true : c.type === ELEMENT && c.tag === 'slot' ? true : c.type === ELEMENT && !['q-tooltip', 'q-menu', 'q-icon', 'q-badge'].includes(c.tag) && !hidden(c) && words(c)))

function problems(n, parents = []) {
  const out = []
  const say = (what) => out.push(`${n.loc.start.line}: <${n.tag}> ${what}`)
  const below = inside(n)
  const chipBtn = n.tag === 'q-chip' && value(n, 'role') === 'button' // ChipBtn itself
  if (onClick(n) && !chipBtn && !REAL.has(n.tag) && !isComponent(n) && !(has(n, 'role') && has(n, 'tabindex')) && !below.some((c) => c.tag === 'HitButton')) say('is clicked but is not a control: use a <button>, or put a HitButton inside it')
  if (n.tag === 'q-chip' && has(n, 'clickable') && !chipBtn) say('is clicked: use ChipBtn')
  if (n.tag === 'q-chip' && has(n, 'removable') && !has(n, 'remove-aria-label')) say('needs remove-aria-label')
  if (n.tag === 'q-item' && value(n, 'tag') === 'label' && value(n, 'tabindex') !== '-1') say('is a label around a field: tabindex="-1", or it is a second Tab stop')
  if (n.tag === 'q-item' && has(n, 'clickable')) {
    if (below.some((c) => c.tag === 'HitButton')) { if (value(n, 'tabindex') !== '-1') say('holds a HitButton: tabindex="-1", or it is a second Tab stop') } else {
      if (!has(n, 'role')) say('is clicked: role="button", "menuitem" or "option"')
      const c = below.find((x) => CONTROLS.has(x.tag) && !hidden(x) && !parentsOf(x, n).some((p) => p.tag === 'q-menu'))
      // A bound role may depend on the same switch as the control (view or edit mode), which only its author can judge.
      if (c && attr(n, 'role')?.type === 6) say(`has a control inside (${c.tag}): put its title in a HitButton instead of giving it a role`)
    }
    if (parents.some((p) => ['q-menu', 'q-btn-dropdown'].includes(p.tag)) && !/^menuitem/.test(value(n, 'role') || '')) say('is a menu entry: role="menuitem"')
  }
  if (['q-btn', 'button'].includes(n.tag) && !hidden(n) && !has(n, 'label', 'aria-label') && !words(n)) say('has no name: aria-label')
  if (FIELDS.has(n.tag) && !hidden(n) && !has(n, 'label', 'aria-label')) say('has no name: label or aria-label')
  if (n.tag === 'q-dialog' && !has(n, 'aria-label', 'aria-labelledby')) say('has no name: aria-label')
  return [...out, ...kids(n).flatMap((c) => problems(c, [...parents, n]))]
}
function parentsOf(x, top) {
  const path = (n) => { for (const c of kids(n)) { if (c === x) return [n]; const p = path(c); if (p) return [n, ...p] } return null }
  return path(top) || []
}

const files = globSync('**/*.vue', { cwd: ROOT }).sort()

test('there are templates to check', () => assert.ok(files.length > 80))
for (const file of files) {
  test(`${file}: every control can be reached and has a name`, () => {
    const src = readFileSync(ROOT + file, 'utf8')
    const body = src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
    const found = parse(body).children.filter((c) => c.type === ELEMENT).flatMap((c) => problems(c))
    assert.deepEqual(found, [], `\n${found.map((x) => `${file}:${x}`).join('\n')}\n`)
  })
}

// #1018: a q-select names Quasar's q-menu the listbox and puts a focusable virtual-scroll wrapper before its options, which axe
// fails on aria-required-children. The Library's Sort hands the listbox to the element holding the options when the menu opens
// (selectListbox.js); the editor's other selects are their own findings, so only this one is checked here.
test('library/LibraryPage.vue: the Sort select hands its listbox to the options', () => {
  const file = 'library/LibraryPage.vue'
  const src = readFileSync(ROOT + file, 'utf8')
  const body = src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
  const all = parse(body).children.filter((c) => c.type === ELEMENT).flatMap((c) => [c, ...inside(c)])
  const sort = all.find((n) => n.tag === 'q-select' && value(n, 'label') === 'Sort')
  assert.ok(sort, `${file}: no q-select labelled Sort`)
  assert.ok(sort.props.some((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'popup-show'), `${file}:${sort.loc.start.line}: <q-select> Sort does not tidy its listbox on popup-show`)
  assert.match(src, /from '\.\.\/a11y\/selectListbox\.js'/, `${file}: selectListbox.js is not imported`)
})

// #1020 (F-a11y-04): Quasar's QBadge hardcodes role="status", so a static badge that shows a number is a live region of its
// own: the Add-an-item rows ended in a bare "2", and the Plan count was read twice. A number-only badge is drawn, not
// written: keep it out of the accessibility tree, and name a level in an ep-sr span, as RefTabs' count badge does.
const walk = (n) => kids(n).flatMap((c) => [{ n: c, parent: n }, ...walk(c)])
const exp = (n, name) => { const a = attr(n, name); return a?.type === 7 ? a.exp?.content : undefined }
const textOf = (b) => (b.children || []).map((c) => (c.type === TEXT ? c.content : c.type === INTERPOLATION ? `{{ ${c.content.content} }}` : '')).join('')
// Its words are a number alone: no label prop, and nothing but `${...}` between the tags.
const numberOnly = (b) => {
  const said = (b.children || []).filter((c) => (c.type === TEXT ? !!c.content.trim() : c.type === INTERPOLATION ? true : false))
  return said.length ? said.every((c) => c.type === INTERPOLATION) : exp(b, 'label') !== undefined
}
const levelBadge = (b) => /\blvl\b/.test(exp(b, 'label') || '') || /\blvl\b/.test(textOf(b))
const srLevel = (parent) => kids(parent).some((c) => (value(c, 'class') || '').split(/\s+/).includes('ep-sr') && /\bLevel\b/.test(textOf(c)))

const badges = files.flatMap((file) => {
  const src = readFileSync(ROOT + file, 'utf8')
  const body = src.replace(/<(script|style)[\s\S]*?<\/\1>/g, (x) => x.replace(/[^\n]/g, ' '))
  return parse(body).children.filter((c) => c.type === ELEMENT)
    .flatMap((c) => [{ n: c, parent: null }, ...walk(c)])
    .filter((x) => x.n.tag === 'q-badge')
    .map((x) => ({ ...x, where: `${file}:${x.n.loc.start.line}` }))
})

test('there are number badges to check', () => assert.ok(badges.filter((b) => numberOnly(b.n)).length >= 4))
test('a badge that shows only a number is out of the accessibility tree', () => {
  const found = badges.filter((b) => numberOnly(b.n) && !hidden(b.n)).map((b) => `${b.where}: <q-badge> shows a number: aria-hidden="true"`)
  assert.deepEqual(found, [], `\n${found.join('\n')}\n`)
})
test('a level badge names its level for assistive tech', () => {
  const found = badges.filter((b) => levelBadge(b.n) && hidden(b.n) && !srLevel(b.parent)).map((b) => `${b.where}: <q-badge> is the bare level: add <span class="ep-sr">Level …</span> beside it`)
  assert.deepEqual(found, [], `\n${found.join('\n')}\n`)
})
