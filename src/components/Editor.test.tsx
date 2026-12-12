// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { tokenize } from '../engine/highlight'
import Editor from './Editor'

/**
 * The editor, checked where it can actually break.
 *
 * `highlight.test.ts` proves the tokens reassemble into the original string. This checks the
 * other half of the same promise: that the two layers on screen really do hold the same
 * characters, before and after typing. jsdom does no layout, so it cannot tell whether they
 * line up visually — that is stated plainly in the README rather than pretended here — but it
 * can catch the failure that would cause the drift, which is the backdrop holding different
 * text from the textarea.
 */

async function mount(initial: string, withTokens: boolean) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  let value = initial

  const draw = async () => {
    await act(async () => {
      root.render(
        <Editor
          value={value}
          tokens={withTokens ? tokenize(value) : null}
          label="editor"
          onChange={(next) => {
            value = next
          }}
        />,
      )
    })
  }

  await draw()

  const textarea = () => container.querySelector('textarea')!
  const backdrop = () => container.querySelector('.editor-backdrop')!

  return {
    container,
    textarea,
    backdrop,
    value: () => value,
    async type(next: string) {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      setter.call(textarea(), next)
      await act(async () => {
        textarea().dispatchEvent(new Event('input', { bubbles: true }))
      })
      await draw()
    },
    cleanup: () => act(() => root.unmount()),
  }
}

const SOURCE = 'const greeting: string = "hi"\nconsole.log(greeting)'

describe('Editor', () => {
  it('shows the code in the textarea and the same code in the backdrop', async () => {
    const editor = await mount(SOURCE, true)

    expect(editor.textarea().value).toBe(SOURCE)
    expect(editor.backdrop().textContent).toBe(SOURCE)

    editor.cleanup()
  })

  it('keeps the two layers identical after typing', async () => {
    const editor = await mount(SOURCE, true)
    const edited = SOURCE + '\nconst n: number = 42 // added'

    await editor.type(edited)

    expect(editor.value()).toBe(edited)
    expect(editor.textarea().value).toBe(edited)
    expect(editor.backdrop().textContent).toBe(edited)

    editor.cleanup()
  })

  it('works, unhighlighted, before the compiler has loaded', async () => {
    // The editor must be usable while the 3.5 MB compiler is still arriving. Highlighting is
    // decoration; typing is not.
    const editor = await mount(SOURCE, false)

    expect(editor.backdrop().textContent).toBe(SOURCE)
    expect(editor.backdrop().querySelectorAll('span')).toHaveLength(0)

    await editor.type('let x = 1')
    expect(editor.value()).toBe('let x = 1')

    editor.cleanup()
  })

  it('colours the code once it can, without changing the text', async () => {
    const editor = await mount(SOURCE, true)

    const coloured = editor.backdrop().querySelectorAll('span')
    expect(coloured.length).toBeGreaterThan(0)
    expect([...coloured].every((span) => span.className.startsWith('tok-'))).toBe(true)
    expect(editor.backdrop().textContent).toBe(SOURCE)

    editor.cleanup()
  })

  it('does not wrap either layer, so the two cannot disagree about where lines break', async () => {
    // The alignment rests on this. A soft-wrapping textarea and a wrapping `pre` each decide
    // where to break a long line, and any disagreement slides the colours sideways.
    const editor = await mount(SOURCE, true)
    expect(editor.textarea().getAttribute('wrap')).toBe('off')
    editor.cleanup()
  })

  it('hides the backdrop from assistive technology, since the textarea already exposes the text', async () => {
    const editor = await mount(SOURCE, true)

    expect(editor.backdrop().getAttribute('aria-hidden')).toBe('true')
    expect(editor.textarea().getAttribute('aria-label')).toBe('editor')

    editor.cleanup()
  })

  it('pins both layers to left-to-right, whatever language surrounds them', async () => {
    const editor = await mount(SOURCE, true)

    expect(editor.textarea().getAttribute('dir')).toBe('ltr')
    expect(editor.backdrop().getAttribute('dir')).toBe('ltr')

    editor.cleanup()
  })

  it('grows with the code rather than scrolling a fixed box', async () => {
    const short = await mount('a', true)
    const shortRows = Number(short.textarea().getAttribute('rows'))
    short.cleanup()

    const long = await mount(Array.from({ length: 30 }, (_, i) => `const x${i} = ${i}`).join('\n'), true)
    const longRows = Number(long.textarea().getAttribute('rows'))
    long.cleanup()

    expect(longRows).toBeGreaterThan(shortRows)
  })
})
