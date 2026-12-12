// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import i18next from '../i18n'
import App from '../App'
import { LESSONS } from '../lessons/catalog'
import { lessonTasks } from '../lessons/types'
import he from '../locales/he.json'
import { parseProgress, STORAGE_KEY, taskKey } from '../shared/progress'

/**
 * Not losing your place, end to end.
 *
 * The unit tests cover the stored value and its validation. These cover the part that
 * actually matters to a person: type something, close the page, come back, and it is still
 * there. That path runs through a React state initialiser, a debounced write, a flush on
 * unmount and a read on the next mount, and a mistake in any one of them loses work while
 * every unit test still passes.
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
    editor: () => container.querySelector('textarea.editor') as HTMLTextAreaElement | null,
    /** Unmounting is how the page is "closed": the provider flushes what it has not written. */
    close: async () => {
      await act(async () => root.unmount())
      container.remove()
    },
  }
}

async function typeInEditor(editor: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  setter.call(editor, value)
  await act(async () => {
    editor.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const stored = () => parseProgress(localStorage.getItem(STORAGE_KEY))

const FIRST = LESSONS[0]
const MY_CODE = 'const mine: string = "I wrote this"'

describe('keeping your place', () => {
  beforeEach(async () => {
    localStorage.removeItem(STORAGE_KEY)
    await i18next.changeLanguage('he')
  })

  it('still has the code you typed after the page is closed and opened again', async () => {
    const first = await render(`/lesson/${FIRST.slug}`)
    await typeInEditor(first.editor()!, MY_CODE)
    await first.close()

    const second = await render(`/lesson/${FIRST.slug}`)
    expect(second.editor()!.value).toBe(MY_CODE)
    await second.close()
  })

  it('writes the code to storage under the lesson and exercise it belongs to', async () => {
    const screen = await render(`/lesson/${FIRST.slug}`)
    await typeInEditor(screen.editor()!, MY_CODE)
    await screen.close()

    expect(stored().tasks[taskKey(FIRST.slug, 0)]?.source).toBe(MY_CODE)
  })

  it('does not claim the exercise passed just because the code was saved', async () => {
    // Saving what you typed is not a verdict on it. The only thing that may mark an exercise
    // solved is the compiler agreeing, and that happens on Check.
    const screen = await render(`/lesson/${FIRST.slug}`)
    await typeInEditor(screen.editor()!, MY_CODE)
    await screen.close()

    expect(stored().tasks[taskKey(FIRST.slug, 0)]?.passed).toBe(false)
    expect(screen.text()).not.toContain(he.playground.solvedEarlier)
  })

  it('shows no pass or fail marks on restored code until it is checked again', async () => {
    const first = await render(`/lesson/${FIRST.slug}`)
    await typeInEditor(first.editor()!, MY_CODE)
    await first.close()

    const second = await render(`/lesson/${FIRST.slug}`)
    expect(second.container.querySelectorAll('.requirement.pass')).toHaveLength(0)
    expect(second.container.querySelectorAll('.requirement.fail')).toHaveLength(0)
    await second.close()
  })

  it('keeps each exercise separate from the others', async () => {
    const mine = await render(`/lesson/${FIRST.slug}`)
    await typeInEditor(mine.editor()!, MY_CODE)
    await mine.close()

    const other = LESSONS[1]
    const second = await render(`/lesson/${other.slug}`)
    expect(second.editor()!.value).not.toBe(MY_CODE)
    expect(second.editor()!.value).toBe(lessonTasks(other)[0].starter)
    await second.close()
  })

  it('forgets the saved code when Reset is pressed, so it does not come back', async () => {
    const first = await render(`/lesson/${FIRST.slug}`)
    await typeInEditor(first.editor()!, MY_CODE)

    const reset = [...first.container.querySelectorAll('button')].find((b) => b.textContent === he.playground.reset)!
    await act(async () => reset.click())
    expect(first.editor()!.value).toBe(lessonTasks(FIRST)[0].starter)
    await first.close()

    const second = await render(`/lesson/${FIRST.slug}`)
    expect(second.editor()!.value).toBe(lessonTasks(FIRST)[0].starter)
    await second.close()
  })

  it('offers to carry on from the last lesson opened', async () => {
    const lesson = await render(`/lesson/${LESSONS[2].slug}`)
    await lesson.close()

    const home = await render('/')
    expect(home.text()).toContain(he.lessons[LESSONS[2].slug as keyof typeof he.lessons].title)
    const link = [...home.container.querySelectorAll('a')].find((a) =>
      a.getAttribute('href')?.endsWith(`/lesson/${LESSONS[2].slug}`),
    )
    expect(link).toBeDefined()
    await home.close()
  })

  it('offers nothing to carry on from before any lesson is opened', async () => {
    const home = await render('/')
    expect(home.container.querySelector('.carry-on')).toBeNull()
    await home.close()
  })

  it('does not offer to carry on from a lesson that no longer exists', async () => {
    // Progress outlives the course it was made in. A slug that has been renamed or removed
    // is not somewhere to go back to, and a link to it would 404.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, lastLesson: 'a-lesson-that-was-deleted', tasks: {} }),
    )

    const home = await render('/')
    expect(home.container.querySelector('.carry-on')).toBeNull()
    await home.close()
  })

  it('remembers nothing from a page that is not a lesson', async () => {
    const missing = await render('/lesson/no-such-lesson')
    await missing.close()
    expect(stored().lastLesson).toBeNull()
  })

  it('marks a finished lesson in the list, and counts it', async () => {
    const tasks = lessonTasks(FIRST).length
    const tasksPassed = Object.fromEntries(
      Array.from({ length: tasks }, (_, index) => [taskKey(FIRST.slug, index), { source: 'x', passed: true }]),
    )
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, lastLesson: null, tasks: tasksPassed }))

    const home = await render('/')
    expect(home.container.querySelectorAll('.lesson-card.done')).toHaveLength(1)
    expect(home.text()).toContain(he.home.lessonDone)
    await home.close()
  })

  it('erases everything when the reset on the home page is confirmed', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        lastLesson: FIRST.slug,
        tasks: Object.fromEntries(
          lessonTasks(FIRST).map((_, index) => [taskKey(FIRST.slug, index), { source: 'x', passed: true }]),
        ),
      }),
    )

    const home = await render('/')
    const ask = [...home.container.querySelectorAll('button')].find((b) => b.textContent === he.home.reset)!
    await act(async () => ask.click())

    // Asks twice: this throws away work and cannot be undone.
    const confirm = [...home.container.querySelectorAll('button')].find((b) => b.textContent === he.home.resetConfirm)!
    expect(confirm).toBeDefined()
    await act(async () => confirm.click())

    expect(home.container.querySelectorAll('.lesson-card.done')).toHaveLength(0)
    expect(stored().tasks).toEqual({})
    await home.close()
  })

  it('leaves everything alone when the reset is cancelled', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        lastLesson: FIRST.slug,
        tasks: Object.fromEntries(
          lessonTasks(FIRST).map((_, index) => [taskKey(FIRST.slug, index), { source: 'x', passed: true }]),
        ),
      }),
    )

    const home = await render('/')
    const ask = [...home.container.querySelectorAll('button')].find((b) => b.textContent === he.home.reset)!
    await act(async () => ask.click())
    const cancel = [...home.container.querySelectorAll('button')].find((b) => b.textContent === he.home.resetCancel)!
    await act(async () => cancel.click())

    expect(home.container.querySelectorAll('.lesson-card.done')).toHaveLength(1)
    expect(Object.keys(stored().tasks).length).toBeGreaterThan(0)
    await home.close()
  })

  it('opens normally when storage holds something it cannot read', async () => {
    // The worst case: a stale or corrupt key that a reader cannot see or clear. It must cost
    // them their progress, not the page.
    localStorage.setItem(STORAGE_KEY, '{ this is not json')

    const home = await render('/')
    expect(home.text()).toContain(he.home.intro)
    await home.close()

    const lesson = await render(`/lesson/${FIRST.slug}`)
    expect(lesson.editor()!.value).toBe(lessonTasks(FIRST)[0].starter)
    await lesson.close()
  })
})
