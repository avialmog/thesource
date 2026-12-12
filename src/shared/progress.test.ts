import { describe, expect, it } from 'vitest'
import {
  courseProgress,
  EMPTY_PROGRESS,
  isPassed,
  lessonProgress,
  parseProgress,
  PROGRESS_VERSION,
  savedSource,
  taskKey,
  withLastLesson,
  withTaskCleared,
  withTaskPassed,
  withTaskSource,
  type Progress,
} from './progress'

/**
 * Progress, tested mostly for what happens when storage lies.
 *
 * `localStorage` is shared with every earlier version of this app and with anything else on
 * the origin, so what comes out of it is untrusted input. The failure to avoid is not losing
 * progress — that is a disappointment — but throwing while reading it, which happens during
 * the first render and takes the whole page down. Someone who only wanted to read a lesson
 * would get a blank screen because of a stale key they cannot see or clear.
 */

const fresh = (): Progress => ({ version: PROGRESS_VERSION, lastLesson: null, tasks: {} })

describe('taskKey', () => {
  it('identifies an exercise by lesson and position', () => {
    expect(taskKey('generics', 0)).toBe('generics#0')
    expect(taskKey('generics', 1)).not.toBe(taskKey('generics', 0))
    expect(taskKey('functions', 0)).not.toBe(taskKey('generics', 0))
  })
})

describe('parseProgress', () => {
  it('returns an empty record when there is nothing stored', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS)
  })

  it.each([
    ['not json at all', 'hello {'],
    ['an empty string', ''],
    ['a json array', '[1,2,3]'],
    ['a json string', '"progress"'],
    ['a json number', '42'],
    ['json null', 'null'],
    ['an object with no version', '{"tasks":{}}'],
    ['a version from the future', '{"version":99,"tasks":{"a#0":{"source":"x","passed":true}}}'],
    ['a version as a string', '{"version":"1","tasks":{}}'],
  ])('survives %s', (_name, raw) => {
    expect(parseProgress(raw)).toEqual(EMPTY_PROGRESS)
  })

  it('reads a record it wrote itself', () => {
    const original = withTaskPassed(withTaskSource(withLastLesson(fresh(), 'generics'), 'generics#0', 'code'), 'generics#0', true)
    expect(parseProgress(JSON.stringify(original))).toEqual(original)
  })

  it('drops one malformed entry and keeps the rest', () => {
    // A single bad entry must not cost the learner everything else they have done.
    const raw = JSON.stringify({
      version: PROGRESS_VERSION,
      lastLesson: 'generics',
      tasks: {
        'good#0': { source: 'ok', passed: true },
        'bad#0': { passed: true },
        'bad#1': null,
        'bad#2': 'just a string',
        'bad#3': { source: 42 },
        'good#1': { source: 'also ok', passed: false },
      },
    })

    const progress = parseProgress(raw)
    expect(Object.keys(progress.tasks).sort()).toEqual(['good#0', 'good#1'])
    expect(progress.lastLesson).toBe('generics')
  })

  it('treats anything other than true as not passed', () => {
    const raw = JSON.stringify({
      version: PROGRESS_VERSION,
      tasks: { 'a#0': { source: 'x', passed: 'yes' }, 'a#1': { source: 'y', passed: 1 } },
    })
    expect(isPassed(parseProgress(raw), 'a#0')).toBe(false)
    expect(isPassed(parseProgress(raw), 'a#1')).toBe(false)
  })

  it('ignores a lastLesson that is not a string', () => {
    const raw = JSON.stringify({ version: PROGRESS_VERSION, lastLesson: { slug: 'generics' }, tasks: {} })
    expect(parseProgress(raw).lastLesson).toBeNull()
  })

  it('keeps an empty saved source, which is not the same as having no saved source', () => {
    // Someone who deleted everything in the editor and left has saved an empty file, and
    // restoring the starter over it would put back code they removed on purpose.
    const raw = JSON.stringify({ version: PROGRESS_VERSION, tasks: { 'a#0': { source: '', passed: false } } })
    expect(savedSource(parseProgress(raw), 'a#0')).toBe('')
    expect(savedSource(parseProgress(raw), 'b#0')).toBeNull()
  })
})

describe('updating progress', () => {
  it('stores what the learner typed', () => {
    const progress = withTaskSource(fresh(), 'a#0', 'const x = 1')
    expect(savedSource(progress, 'a#0')).toBe('const x = 1')
  })

  it('returns the identical object when nothing changed, so React does not re-render for nothing', () => {
    // Identity, not equality: this is what stops a keystroke that changes nothing — and the
    // debounced write that would follow it — from happening at all.
    const typed = withTaskSource(fresh(), 'a#0', 'same')
    expect(withTaskSource(typed, 'a#0', 'same')).toBe(typed)

    const visited = withLastLesson(fresh(), 'generics')
    expect(withLastLesson(visited, 'generics')).toBe(visited)

    const empty = fresh()
    expect(withTaskCleared(empty, 'never-started#0')).toBe(empty)

    const passed = withTaskPassed(fresh(), 'a#0', true)
    expect(withTaskPassed(passed, 'a#0', true)).toBe(passed)
  })

  it('never treats itself as mutable', () => {
    const before = withTaskSource(fresh(), 'a#0', 'first')
    const after = withTaskSource(before, 'a#0', 'second')

    expect(savedSource(before, 'a#0')).toBe('first')
    expect(savedSource(after, 'a#0')).toBe('second')
  })

  it('remembers that an exercise was solved even after it is edited afterwards', () => {
    // Solving an exercise and then experimenting in the editor does not make it unsolved.
    let progress = withTaskSource(fresh(), 'a#0', 'solution')
    progress = withTaskPassed(progress, 'a#0', true)
    progress = withTaskSource(progress, 'a#0', 'broken experiment')

    expect(isPassed(progress, 'a#0')).toBe(true)
    expect(savedSource(progress, 'a#0')).toBe('broken experiment')
  })

  it('never unsets passed', () => {
    const progress = withTaskPassed(fresh(), 'a#0', true)
    expect(isPassed(withTaskPassed(progress, 'a#0', false), 'a#0')).toBe(true)
  })

  it('does not record a failed attempt as an attempt at all', () => {
    expect(withTaskPassed(fresh(), 'a#0', false).tasks).toEqual({})
  })

  it('forgets an exercise completely when it is reset', () => {
    let progress = withTaskPassed(withTaskSource(fresh(), 'a#0', 'code'), 'a#0', true)
    progress = withTaskSource(progress, 'b#0', 'other')

    const cleared = withTaskCleared(progress, 'a#0')
    expect(savedSource(cleared, 'a#0')).toBeNull()
    expect(isPassed(cleared, 'a#0')).toBe(false)
    expect(savedSource(cleared, 'b#0')).toBe('other')
  })
})

describe('counting progress', () => {
  it('reports a lesson part-finished until every exercise in it passes', () => {
    let progress = fresh()
    expect(lessonProgress(progress, 'lesson', 2)).toEqual({ passed: 0, total: 2, done: false })

    progress = withTaskPassed(progress, taskKey('lesson', 0), true)
    expect(lessonProgress(progress, 'lesson', 2)).toEqual({ passed: 1, total: 2, done: false })

    progress = withTaskPassed(progress, taskKey('lesson', 1), true)
    expect(lessonProgress(progress, 'lesson', 2)).toEqual({ passed: 2, total: 2, done: true })
  })

  it('does not count an exercise the lesson no longer has', () => {
    // Progress outlives edits to the course. A lesson cut from three exercises to two is
    // finished at two, not stuck at two of three.
    const progress = withTaskPassed(withTaskPassed(fresh(), 'lesson#0', true), 'lesson#2', true)
    expect(lessonProgress(progress, 'lesson', 2)).toEqual({ passed: 1, total: 2, done: false })
  })

  it('calls a lesson with no exercises unfinished rather than vacuously finished', () => {
    expect(lessonProgress(fresh(), 'lesson', 0)).toEqual({ passed: 0, total: 0, done: false })
  })

  it('counts finished lessons across the course', () => {
    const lessons = [
      { slug: 'a', taskCount: 1 },
      { slug: 'b', taskCount: 2 },
      { slug: 'c', taskCount: 1 },
    ]

    let progress = withTaskPassed(fresh(), 'a#0', true)
    expect(courseProgress(progress, lessons)).toEqual({ done: 1, total: 3 })

    progress = withTaskPassed(progress, 'b#0', true)
    expect(courseProgress(progress, lessons), 'half a lesson is not a lesson').toEqual({ done: 1, total: 3 })

    progress = withTaskPassed(progress, 'b#1', true)
    expect(courseProgress(progress, lessons)).toEqual({ done: 2, total: 3 })
  })
})
