import ts from 'typescript'

/**
 * Syntax highlighting using TypeScript's own scanner.
 *
 * The obvious move was a highlighting editor component — CodeMirror or Monaco. Both would
 * have roughly doubled the download for a course whose whole point is already a 3.5 MB
 * compiler, and Monaco in particular ships a second copy of TypeScript. But the compiler is
 * here, and a compiler by definition contains a correct tokenizer for the language. So the
 * highlighting is done by the same scanner `tsc` uses, which means it cannot disagree with
 * the compiler about what is a keyword, where a template literal ends, or whether a `/` began
 * a regex — the three things hand-written highlighters get wrong.
 *
 * It is lexical, not semantic: this knows `interface` is a keyword, and does not know whether
 * `Point` is a type or a variable, because that question needs a type checker and an answer
 * per keystroke. Primitive type keywords are coloured apart from control-flow ones, which
 * covers the distinction that matters most in a course about types.
 */

export type TokenKind =
  | 'plain'
  /** `if`, `return`, `const` — the language's control and declaration words. */
  | 'keyword'
  /** `string`, `number`, `unknown`, `never` — words that name a type. */
  | 'type'
  | 'string'
  | 'number'
  | 'comment'
  | 'punctuation'

export interface Token {
  text: string
  kind: TokenKind
}

/**
 * Keywords that name a type rather than do something.
 *
 * Listed by token kind rather than by spelling, so a word used both ways cannot be
 * misclassified by a string comparison.
 */
const TYPE_KEYWORDS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.AnyKeyword,
  ts.SyntaxKind.BigIntKeyword,
  ts.SyntaxKind.BooleanKeyword,
  ts.SyntaxKind.InterfaceKeyword,
  ts.SyntaxKind.NeverKeyword,
  ts.SyntaxKind.NumberKeyword,
  ts.SyntaxKind.ObjectKeyword,
  ts.SyntaxKind.StringKeyword,
  ts.SyntaxKind.SymbolKeyword,
  ts.SyntaxKind.TypeKeyword,
  ts.SyntaxKind.UndefinedKeyword,
  ts.SyntaxKind.UnknownKeyword,
  ts.SyntaxKind.VoidKeyword,
])

const STRING_KINDS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
  ts.SyntaxKind.RegularExpressionLiteral,
])

function kindOf(kind: ts.SyntaxKind): TokenKind {
  if (kind === ts.SyntaxKind.SingleLineCommentTrivia || kind === ts.SyntaxKind.MultiLineCommentTrivia) return 'comment'
  if (STRING_KINDS.has(kind)) return 'string'
  if (kind === ts.SyntaxKind.NumericLiteral || kind === ts.SyntaxKind.BigIntLiteral) return 'number'
  if (TYPE_KEYWORDS.has(kind)) return 'type'
  // Covers every reserved word and contextual keyword the scanner recognises, so this does
  // not need updating when the language gains one.
  if (kind >= ts.SyntaxKind.FirstKeyword && kind <= ts.SyntaxKind.LastKeyword) return 'keyword'
  if (kind >= ts.SyntaxKind.FirstPunctuation && kind <= ts.SyntaxKind.LastPunctuation) return 'punctuation'
  return 'plain'
}

/**
 * Splits `source` into coloured runs that join back into exactly `source`.
 *
 * That last property is not a nicety. The highlighted copy sits behind a transparent
 * textarea, aligned character for character, so a single dropped or added character would
 * slide the colours away from the text under the learner's cursor. Trivia are therefore kept
 * rather than skipped, and each token's text is taken by position from the original string
 * instead of from the scanner's own view of it — `getTokenText` normalises some escapes, and
 * normalising would break the alignment.
 */
export function tokenize(source: string): Token[] {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, /* skipTrivia */ false, ts.LanguageVariant.Standard, source)

  const tokens: Token[] = []
  let at = 0

  const push = (end: number, kind: TokenKind) => {
    if (end <= at) return
    const text = source.slice(at, end)
    const previous = tokens[tokens.length - 1]
    // Merged runs keep the DOM small: a line of code is mostly plain text and whitespace,
    // and one span per character would be slower to render than the highlighting is worth.
    if (previous && previous.kind === kind) previous.text += text
    else tokens.push({ text, kind })
    at = end
  }

  while (true) {
    const kind = scanner.scan()
    if (kind === ts.SyntaxKind.EndOfFileToken) break

    // Anything the scanner skipped over stays plain, so no character is ever lost even if
    // the scanner's accounting and ours disagree.
    push(scanner.getTokenStart(), 'plain')
    push(scanner.getTokenEnd(), kindOf(kind))
  }

  push(source.length, 'plain')
  return tokens
}
