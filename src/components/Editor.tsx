import { useRef } from 'react'
import type { Token } from '../engine/highlight'
import Highlighted from './Highlighted'

/**
 * A code editor: a real `textarea` with a coloured copy of the text behind it.
 *
 * The textarea is kept rather than replaced by a custom editor, because it is the only thing
 * that gets the hard parts right for free — the caret, selection, undo, autocorrect being
 * off, and above all the phone keyboard. A `contenteditable` or a canvas editor has to
 * reimplement all of it, and gets the mobile keyboard wrong in ways that are hard to notice
 * on a desktop.
 *
 * So the text is drawn twice: once invisibly in the textarea, which handles all input, and
 * once in a `pre` underneath it that is coloured and cannot be interacted with. The two are
 * the same string in the same font at the same position, so they land on top of each other.
 *
 * Both layers wrap not at all — `wrap="off"` and `white-space: pre` — and scroll together.
 * Soft wrapping was the alternative, and it is the thing most likely to break this: the
 * textarea and the `pre` would each decide where to break long lines, and any disagreement
 * would slide the colours sideways from the characters they belong to. Not wrapping removes
 * the disagreement rather than trying to match two wrapping algorithms, at the price of
 * scrolling sideways on a narrow screen.
 *
 * Before the compiler has loaded there are no tokens, and the editor shows plain text and
 * works normally. Highlighting is decoration; typing is not.
 */
export default function Editor({
  value,
  tokens,
  label,
  onChange,
}: {
  value: string
  /** Coloured runs of exactly `value`, or `null` to show it plain. */
  tokens: Token[] | null
  label: string
  onChange: (next: string) => void
}) {
  const backdrop = useRef<HTMLPreElement>(null)

  const rows = Math.max(8, value.split('\n').length + 1)

  return (
    <div className="editor-stack">
      {/*
        Hidden from assistive technology: it is a second copy of text the textarea already
        exposes, and announcing it twice would be worse than not colouring it at all.
      */}
      <pre className="editor-backdrop" dir="ltr" aria-hidden="true" ref={backdrop}>
        <code>
          <Highlighted text={value} tokens={tokens} />
        </code>
      </pre>

      {/* The editor is LTR and monospaced regardless of the surrounding language. */}
      <textarea
        className="editor"
        dir="ltr"
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-label={label}
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          // Written straight to the node rather than held in state: this fires on every
          // scrolled pixel, and a re-render per pixel would make the editor stutter on a
          // phone for no visible benefit.
          const node = backdrop.current
          if (!node) return
          node.scrollTop = e.currentTarget.scrollTop
          node.scrollLeft = e.currentTarget.scrollLeft
        }}
      />
    </div>
  )
}
