// #1027 (F-a11y-11): at 200% zoom a desktop window is a 960x540 CSS viewport, and the fixed plan rail and sheet column
// left the reference pane 124px, too narrow to read (WCAG 1.4.4). It wraps under the sheet instead, where it gets the
// window's width.
export const PLAN_W = 280 // the plan rail, when open
export const SHEET_W = 556 // the sheet column, including its scroll bar
// The narrowest a reference column is still read at. The split arrangement at 1600px gives each of its two columns 382px.
export const REF_MIN = 380
export const SPLIT_AT = 1600 // two reference columns from here up
export const ROW_AT = PLAN_W + SHEET_W + REF_MIN // one reference column beside the sheet from here up

/** `split`: two reference columns; `row`: one beside the sheet; `stacked`: under the sheet, the page scrolling as one. */
export function layoutFor(viewport) {
  if (viewport >= SPLIT_AT) return 'split'
  if (viewport >= ROW_AT) return 'row'
  return 'stacked'
}

/** The width a reference column gets: two share the room beside the sheet, one takes it, a stacked pane takes the rest of the page. */
export function refWidth(viewport, layout = layoutFor(viewport)) {
  if (layout === 'stacked') return viewport - PLAN_W
  const beside = viewport - PLAN_W - SHEET_W
  return layout === 'split' ? Math.floor(beside / 2) : beside
}
