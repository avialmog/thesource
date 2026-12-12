// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import i18next from '../i18n'
import App from '../App'
import { ENVIRONMENTS } from '../engine/environments'
import { LESSONS } from '../lessons/catalog'
import he from '../locales/he.json'
import en from '../locales/en.json'

/**
 * Does the thing actually appear on screen.
 *
 * Types, unit tests and a clean build all pass on an app that renders a blank page — a
 * missing provider, a bad hook call or a thrown error in one component is invisible to all
 * three. These tests mount the real app, with the real lesson data, and read the text.
 *
 * The compiler is never awaited here. It is loaded in an effect and these tests assert on
 * what is rendered without it, which is also what a reader sees in the first moment.
 */

async function render(path: string) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
  })

  return {
    container,
    text: () => container.textContent ?? '',
    cleanup: () => act(() => root.unmount()),
  }
}

function typeInto(input: HTMLInputElement, value: string) {
  // React listens for the native input event; setting .value alone is not enough.
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('home page', () => {
  it('lists every lesson in the course', async () => {
    await i18next.changeLanguage('he')
    const screen = await render('/')

    for (const lesson of LESSONS) {
      const title = he.lessons[lesson.slug as keyof typeof he.lessons].title
      expect(screen.text(), lesson.slug).toContain(title)
    }
    screen.cleanup()
  })

  it('shows how many lessons there are and roughly how long each takes', async () => {
    const screen = await render('/')
    expect(screen.text()).toContain(String(LESSONS.length))
    expect(screen.container.querySelectorAll('.lesson-card')).toHaveLength(LESSONS.length)
    screen.cleanup()
  })

  it('filters the list by a word that appears only in the prose, not in any title', async () => {
    const screen = await render('/')
    const input = screen.container.querySelector<HTMLInputElement>('input[type="search"]')!

    await act(async () => typeInto(input, 'strictNullChecks'))

    const cards = screen.container.querySelectorAll('.lesson-card')
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThan(LESSONS.length)
    expect(screen.text()).toContain(he.lessons['maybe-missing'].title)
    screen.cleanup()
  })

  it('says so when nothing matches, instead of showing an empty page', async () => {
    const screen = await render('/')
    const input = screen.container.querySelector<HTMLInputElement>('input[type="search"]')!

    await act(async () => typeInto(input, 'qqqqzzzz'))

    expect(screen.container.querySelectorAll('.lesson-card')).toHaveLength(0)
    expect(screen.text()).toContain('qqqqzzzz')
    screen.cleanup()
  })
})

describe('lesson page', () => {
  it('renders the prose, the examples and the exercise of a lesson', async () => {
    await i18next.changeLanguage('he')
    const lesson = LESSONS[2]
    const screen = await render(`/lesson/${lesson.slug}`)
    const text = screen.text()

    const strings = he.lessons[lesson.slug as keyof typeof he.lessons] as Record<string, string>
    expect(text).toContain(strings.title)
    expect(text).toContain(strings.p1)
    // The first exercise prompt, and the editor it is edited in.
    expect(text).toContain(strings.t1)
    expect(screen.container.querySelector('textarea.editor')).not.toBeNull()
    expect(screen.container.querySelectorAll('pre.code').length).toBeGreaterThan(0)
    screen.cleanup()
  })

  it('shows no untranslated keys anywhere in any lesson', async () => {
    // A missing key renders as `lessons.generics.p7`, which is the exact failure the locale
    // tests are meant to prevent — this checks it end to end, through i18next itself.
    for (const lesson of LESSONS) {
      const screen = await render(`/lesson/${lesson.slug}`)
      expect(screen.text(), lesson.slug).not.toMatch(/lessons\.[a-z-]+\./)
      expect(screen.text(), lesson.slug).not.toMatch(/playground\.(requirement|reason)\./)
      screen.cleanup()
    }
  }, 60_000)

  it('states the requirements before any attempt is made', async () => {
    const screen = await render(`/lesson/${LESSONS[0].slug}`)
    const requirements = screen.container.querySelectorAll('.requirement')

    expect(requirements.length).toBe(LESSONS[0].blocks.filter((b) => b.kind === 'task')[0].expectations.length)
    // Nothing is marked pass or fail until the learner asks.
    expect(screen.container.querySelectorAll('.requirement.pass')).toHaveLength(0)
    expect(screen.container.querySelectorAll('.requirement.fail')).toHaveLength(0)
    screen.cleanup()
  })

  it('offers the next lesson, and no previous one on the first', async () => {
    const first = await render(`/lesson/${LESSONS[0].slug}`)
    expect(first.text()).toContain(he.lessons[LESSONS[1].slug as keyof typeof he.lessons].title)
    expect(first.text()).not.toContain(he.lesson.previous)
    first.cleanup()

    const last = await render(`/lesson/${LESSONS[LESSONS.length - 1].slug}`)
    expect(last.text()).toContain(he.lesson.previous)
    expect(last.text()).not.toContain(he.lesson.next + ':')
    last.cleanup()
  })

  it('shows the declarations for a lesson that runs in a declared environment', async () => {
    // A lesson whose exercise calls `files.write` has to show the learner that `files.write`
    // exists and what it takes. Without this panel they would be guessing at an API rather
    // than reading one, which is the opposite of what these lessons are for.
    const withEnvironment = LESSONS.filter((lesson) => lesson.environment !== undefined)
    expect(withEnvironment.length).toBeGreaterThan(0)

    for (const lesson of withEnvironment) {
      const screen = await render(`/lesson/${lesson.slug}`)
      const panel = screen.container.querySelector('details.environment')
      expect(panel, lesson.slug).not.toBeNull()
      expect(screen.text(), lesson.slug).toContain(he.lesson.environment)

      // The real declarations, not a description of them: the panel shows the environment's
      // own text, so what the learner reads cannot drift from what the lesson compiles
      // against.
      const declarations = ENVIRONMENTS[lesson.environment!].declarations.trim()
      expect(panel!.textContent, lesson.slug).toContain(declarations)
      screen.cleanup()
    }
  }, 60_000)

  it('shows no environment panel for a lesson that does not use one', async () => {
    const plain = LESSONS.find((lesson) => lesson.environment === undefined)!
    const screen = await render(`/lesson/${plain.slug}`)
    expect(screen.container.querySelector('details.environment')).toBeNull()
    screen.cleanup()
  })

  it('shows a not-found notice for a slug that does not exist', async () => {
    const screen = await render('/lesson/no-such-lesson')
    expect(screen.text()).toContain('404')
    expect(screen.container.querySelector('textarea.editor')).toBeNull()
    screen.cleanup()
  })
})

describe('language', () => {
  it('starts in Hebrew, right to left', async () => {
    await i18next.changeLanguage('he')
    const screen = await render('/')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('he')
    expect(screen.text()).toContain(he.app.tagline)
    screen.cleanup()
  })

  it('switches to English and flips the direction', async () => {
    const screen = await render('/')
    const toggle = [...screen.container.querySelectorAll('button')].find((b) => b.textContent === he.app.switchLanguage)!

    await act(async () => {
      toggle.click()
    })

    expect(document.documentElement.dir).toBe('ltr')
    expect(screen.text()).toContain(en.app.tagline)
    expect(screen.text()).toContain(en.lessons['why-types'].title)
    screen.cleanup()
    await i18next.changeLanguage('he')
  })

  it('keeps code left-to-right even while the prose is right-to-left', async () => {
    await i18next.changeLanguage('he')
    const screen = await render(`/lesson/${LESSONS[0].slug}`)

    expect(document.documentElement.dir).toBe('rtl')
    for (const pre of screen.container.querySelectorAll('pre.code')) {
      expect(pre.getAttribute('dir')).toBe('ltr')
    }
    expect(screen.container.querySelector('textarea.editor')!.getAttribute('dir')).toBe('ltr')
    screen.cleanup()
  })
})
