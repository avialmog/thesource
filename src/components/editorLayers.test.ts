// Node's `fs` is available here because test files are their own TypeScript project, with
// `node` in its types — see `tsconfig.test.json` for why that is a separate project and not
// a line added to the app's.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Read from disk rather than imported. A `?raw` import was the first attempt and came back
// empty: Vitest stubs CSS imports by default, which is the right default for component tests
// and useless for a test whose subject *is* the stylesheet.
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')

/**
 * The stylesheet rules the editor's two layers depend on.
 *
 * These assert on CSS text, which is a crude kind of test, and it is here because of a bug
 * that nothing else could have caught. The coloured copy of the code and the textarea have to
 * sit exactly on top of each other, and which one is in front decides whether selecting text
 * works: with the textarea in front, the selection rectangle it draws covers the coloured
 * text, so double-clicking a word highlighted it and hid it.
 *
 * jsdom does no layout and no painting, so no rendering test can see any of this, and a
 * browser is not available here. What is left is to state the rules the arrangement rests on
 * and fail if one of them is edited away — which is what happened. This proves the rules are
 * written, not that the result looks right; that distinction is recorded in the README.
 */

/**
 * Every rule in the stylesheet, keyed by its selector list.
 *
 * Built by splitting rather than by searching for a selector. Searching was the first
 * attempt and it was wrong in a way worth recording: a pattern for `.editor` also matched
 * the `.editor, .editor-backdrop` block that happens to start with the same text, so a test
 * meant to check one layer was reading the rules shared by both and passing for the wrong
 * reason.
 *
 * Selectors in a list are sorted, so `.editor, .editor-backdrop` is found under one name
 * whichever order it is written in. Bodies of repeated selectors are joined, so a property
 * set in a later rule still counts as set.
 */
const RULES: Map<string, string> = (() => {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  // The one at-rule in this stylesheet is a media query at the end; its contents are
  // responsive overrides and are not part of what these tests describe.
  const topLevel = withoutComments.slice(0, withoutComments.indexOf('@media'))

  const found = new Map<string, string>()
  for (const match of topLevel.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const key = match[1]
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .sort()
      .join(', ')
    found.set(key, (found.get(key) ?? '') + match[2])
  }
  return found
})()

/** The declarations of exactly this selector list, and nothing else's. */
function rule(...selectors: string[]): string {
  const key = [...selectors].sort().join(', ')
  const body = RULES.get(key)
  expect(body, `no rule found for "${key}"`).toBeTypeOf('string')
  return body!
}

describe('the editor backdrop sits in front of the textarea', () => {
  const backdrop = rule('.editor-backdrop')

  it('puts the coloured text in front, so a selection cannot cover it', () => {
    expect(backdrop).toMatch(/z-index:\s*1\b/)
  })

  it('leaves the backdrop transparent, so it cannot cover the selection either', () => {
    // In front and opaque would hide the selection rectangle completely, which is the
    // opposite mistake and just as wrong.
    expect(backdrop).toMatch(/background:\s*transparent/)
  })

  it('lets clicks through to the textarea underneath', () => {
    expect(backdrop).toMatch(/pointer-events:\s*none/)
  })

  it('gives the background and the border to the textarea, which is behind', () => {
    const editor = rule('.editor')
    expect(editor).toMatch(/background:\s*var\(--bg\)/)
    expect(editor).toMatch(/border-color:\s*var\(--border\)/)
  })

  it('keeps the caret visible even though the textarea text is not', () => {
    const editor = rule('.editor')
    expect(editor).toMatch(/caret-color:\s*var\(--text\)/)
    expect(editor).toMatch(/color:\s*transparent/)
    expect(editor).toMatch(/-webkit-text-fill-color:\s*transparent/)
  })

  it('forces selected text transparent too, so no word is ever drawn twice', () => {
    // A browser may paint selected text in its own colour and ignore the element's, which
    // would make the hidden copy visible on top of the coloured one.
    const selection = rule('.editor::selection')
    expect(selection).toMatch(/background:/)
    expect(selection).toMatch(/-webkit-text-fill-color:\s*transparent/)
  })
})

describe('the two layers share every metric that decides where a character lands', () => {
  const shared = rule('.editor', '.editor-backdrop')

  it.each([
    ['font-family', /font-family:\s*var\(--code-font\)/],
    ['font-size', /font-size:/],
    ['line-height', /line-height:/],
    ['letter-spacing', /letter-spacing:/],
    ['padding', /padding:/],
    ['border width', /border:\s*1px/],
    ['tab-size', /tab-size:/],
  ])('declares %s once, for both', (_name, pattern) => {
    expect(shared).toMatch(pattern)
  })

  it('stops both layers wrapping, so neither can decide where a long line breaks', () => {
    // The alignment rests on this more than on anything else: two wrapping algorithms that
    // disagree slide the colours sideways from the characters they belong to.
    expect(shared).toMatch(/white-space:\s*pre\b/)
    expect(shared).not.toMatch(/white-space:\s*pre-wrap/)
  })

  it.each(['font-size', 'line-height', 'padding'])(
    'does not then override %s on only one of them',
    (property) => {
      for (const selector of ['.editor', '.editor-backdrop']) {
        expect(rule(selector), `${selector} overrides ${property}`).not.toMatch(new RegExp(`${property}:`))
      }
    },
  )
})
