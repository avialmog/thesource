import type { Token } from '../engine/highlight'

/**
 * Coloured code, or the same code plain when there are no tokens yet.
 *
 * Shared by the editor's backdrop and the read-only examples so that the two cannot drift
 * apart — they must agree on markup as well as colour, because a lesson shows an example and
 * then invites the reader to edit something very like it, and a difference in how the two are
 * coloured would read as a difference in the code.
 *
 * `tokens` is trusted to join back into exactly the text it came from; `tokenize` guarantees
 * that, and the editor's alignment depends on it.
 */
export default function Highlighted({ text, tokens }: { text: string; tokens: Token[] | null }) {
  if (tokens === null) return <>{text}</>

  return (
    <>
      {tokens.map((token, index) =>
        token.kind === 'plain' ? (
          token.text
        ) : (
          <span key={index} className={`tok-${token.kind}`}>
            {token.text}
          </span>
        ),
      )}
    </>
  )
}
