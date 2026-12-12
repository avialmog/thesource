import { describe, expect, it } from 'vitest'
import { tokenize, type TokenKind } from './highlight'

/**
 * The highlighter, tested mostly for one property.
 *
 * Colours are cosmetic and a wrong one is a small annoyance. Losing or adding a character is
 * not: the coloured copy sits behind the textarea, aligned character for character, so a
 * single missing character slides every colour after it off the text it belongs to — and it
 * would show up on exactly the inputs nobody tries, like a half-typed string. So the
 * round-trip is checked against everything awkward that can be typed into an editor,
 * including code that does not compile, since that is what an editor contains most of the
 * time.
 */

/** What the highlighter claims about `source`, reassembled. */
function rebuild(source: string): string {
  return tokenize(source)
    .map((token) => token.text)
    .join('')
}

const AWKWARD: Record<string, string> = {
  empty: '',
  'just spaces': '   ',
  'trailing newline': 'const x = 1\n',
  'leading newline': '\nconst x = 1',
  'windows line endings': 'const x = 1\r\nconst y = 2\r\n',
  'blank lines between code': 'const x = 1\n\n\nconst y = 2',
  tabs: '\tif (x) {\n\t\treturn 1\n\t}',
  'unterminated string': 'const s = "oops',
  'unterminated block comment': 'const x = 1 /* and then',
  'unterminated template': 'const s = `oops',
  'template with substitution': 'const s = `a ${1 + 2} b`',
  'nested template': 'const s = `a ${`b ${c} d`} e`',
  'escape in string': 'const s = "a\\nb\\"c"',
  'division not regex': 'const r = a / b / c',
  'regex literal': 'const r = /ab+c/g.test("abc")',
  'comment with code in it': '// const x = "1"\nconst y = 2',
  'unicode identifier': 'const שם = 1',
  'emoji in a string': 'const s = "✨ done"',
  'astral characters': 'const s = "🚀🚀"',
  'only a comment': '// nothing else',
  'decorator-ish': '@thing\nclass A {}',
  'type syntax': 'type A = {a: string} | null',
  'half-typed generic': 'function f<T exte',
  'stray brace': '}',
  'bom at the start': '﻿const x = 1',
  'non-breaking space': 'const x = 1',
}

describe('tokenize', () => {
  it.each(Object.keys(AWKWARD))('puts %s back together exactly', (name) => {
    expect(rebuild(AWKWARD[name])).toBe(AWKWARD[name])
  })

  it('puts a whole realistic lesson back together exactly', () => {
    const source = [
      '// A request, modelled properly.',
      'type RequestState =',
      '  | { status: "idle" }',
      '  | { status: "done"; data: string }',
      '',
      '/* block',
      '   comment */',
      'async function render(state: RequestState): Promise<string> {',
      '  switch (state.status) {',
      '    case "idle": return `waiting ${1 / 2}`',
      '    case "done": return state.data',
      '  }',
      '}',
      '',
      'console.log(await render({ status: "idle" }))',
      '',
    ].join('\n')

    expect(rebuild(source)).toBe(source)
  })

  it('never emits an empty run', () => {
    // An empty span is invisible but still a DOM node, and a sign the position accounting
    // has gone wrong somewhere.
    for (const source of Object.values(AWKWARD)) {
      for (const token of tokenize(source)) expect(token.text, source).not.toBe('')
    }
  })

  it('merges neighbouring runs of the same kind', () => {
    // One span per token would be a span per character of whitespace. The merge keeps the
    // DOM roughly proportional to the code rather than to its length, which matters on a
    // phone; if it ever stops merging, this says so.
    for (const source of Object.values(AWKWARD)) {
      const kinds = tokenize(source).map((token) => token.kind)
      for (let i = 1; i < kinds.length; i++) {
        expect(kinds[i], `${source}: two adjacent ${kinds[i]} runs`).not.toBe(kinds[i - 1])
      }
    }
  })

  /** The kind the highlighter gives the first run containing `needle`. */
  function kindOfFirst(source: string, needle: string): TokenKind | undefined {
    return tokenize(source).find((token) => token.text.includes(needle))?.kind
  }

  it('colours keywords, strings, numbers and comments', () => {
    expect(kindOfFirst('const x = 1', 'const')).toBe('keyword')
    expect(kindOfFirst('const s = "hi"', '"hi"')).toBe('string')
    expect(kindOfFirst('const n = 42', '42')).toBe('number')
    expect(kindOfFirst('// note', '// note')).toBe('comment')
    expect(kindOfFirst('/* note */', '/* note */')).toBe('comment')
  })

  it('separates words that name a type from words that do something', () => {
    // The distinction this course is about, so it is the one classification worth asserting.
    expect(kindOfFirst('let x: string', 'string')).toBe('type')
    expect(kindOfFirst('let x: number', 'number')).toBe('type')
    expect(kindOfFirst('let x: unknown', 'unknown')).toBe('type')
    expect(kindOfFirst('let x: never', 'never')).toBe('type')
    expect(kindOfFirst('interface A {}', 'interface')).toBe('type')

    expect(kindOfFirst('if (x) {}', 'if')).toBe('keyword')
    expect(kindOfFirst('return 1', 'return')).toBe('keyword')
    expect(kindOfFirst('await x', 'await')).toBe('keyword')
  })

  it('leaves a plain identifier plain, because it cannot know what it is', () => {
    // Lexical, not semantic: `Point` could be a type or a value and this does not look it
    // up. Asserted so the limitation is recorded rather than discovered.
    expect(kindOfFirst('const p: Point = q', 'Point')).toBe('plain')
  })

  it('does not treat a word inside a string or comment as a keyword', () => {
    expect(kindOfFirst('const s = "const"', '"const"')).toBe('string')
    expect(kindOfFirst('// const', '// const')).toBe('comment')
  })
})
