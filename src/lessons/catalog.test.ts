import { beforeAll, describe, expect, it } from 'vitest'
import { environmentByName } from '../engine/environments'
import { createChecker, type Checker } from '../engine/typeCheck'
import { checkTask } from '../engine/lessonCheck'
import { LESSONS, lessonBySlug, lessonNeighbours } from './catalog'
import { lessonExamples, lessonTasks, lessonTextKeys } from './types'

/**
 * The course checked against the compiler it teaches.
 *
 * Teaching material rots quietly: an example that claims to produce an error, and does not,
 * is worse than no example, because the learner trusts it and concludes they misunderstood.
 * Every claim in the course is verified here against real `tsc` — so a wrong one fails the
 * build instead of being discovered by a reader.
 */

let checker: Checker

beforeAll(async () => {
  checker = await createChecker()
}, 60_000)

describe('catalog', () => {
  it('has lessons', () => {
    expect(LESSONS.length).toBeGreaterThan(0)
  })

  it('gives every lesson a unique slug', () => {
    const slugs = LESSONS.map((l) => l.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('uses url-safe slugs', () => {
    for (const lesson of LESSONS) expect(lesson.slug).toMatch(/^[a-z0-9-]+$/)
  })

  it('looks a lesson up by slug', () => {
    expect(lessonBySlug(LESSONS[0].slug)).toBe(LESSONS[0])
    expect(lessonBySlug('no-such-lesson')).toBeUndefined()
  })

  it('links each lesson to its neighbours, with no wrap-around at the ends', () => {
    const first = lessonNeighbours(LESSONS[0].slug)
    expect(first.previous).toBeNull()
    expect(first.next).toBe(LESSONS[1])

    const last = lessonNeighbours(LESSONS[LESSONS.length - 1].slug)
    expect(last.next).toBeNull()
    expect(last.previous).toBe(LESSONS[LESSONS.length - 2])
  })

  it('gives every lesson at least one exercise, since reading is not learning', () => {
    for (const lesson of LESSONS) {
      expect(lessonTasks(lesson).length, lesson.slug).toBeGreaterThan(0)
    }
  })

  it('estimates a plausible length for every lesson', () => {
    for (const lesson of LESSONS) {
      expect(lesson.minutes, lesson.slug).toBeGreaterThan(0)
      expect(lesson.minutes, lesson.slug).toBeLessThan(60)
    }
  })
})

describe('examples', () => {
  it('compiles cleanly unless it says otherwise', () => {
    for (const lesson of LESSONS) {
      for (const [index, example] of lessonExamples(lesson).entries()) {
        if (example.expectError !== undefined) continue
        const errors = checker
          .check(example.code, environmentByName(lesson.environment))
          .filter((d) => d.category === 'error')
        expect(errors.map((e) => `TS${e.code}: ${e.message}`), `${lesson.slug} example ${index}`).toEqual([])
      }
    }
  })

  it('produces exactly the error it claims to produce', () => {
    for (const lesson of LESSONS) {
      for (const [index, example] of lessonExamples(lesson).entries()) {
        if (example.expectError === undefined) continue
        const codes = checker.check(example.code, environmentByName(lesson.environment)).map((d) => d.code)
        expect(codes, `${lesson.slug} example ${index}`).toContain(example.expectError)
      }
    }
  })
})

describe('exercises', () => {
  it('starts every exercise from code that does not yet pass', async () => {
    // An exercise that is already solved teaches nothing and reads as a bug.
    for (const lesson of LESSONS) {
      for (const [index, task] of lessonTasks(lesson).entries()) {
        const result = await checkTask(checker, task.expectations, task.starter, environmentByName(lesson.environment))
        expect(result.passed, `${lesson.slug} task ${index} starts already passing`).toBe(false)
      }
    }
  }, 120_000)

  it('accepts its own solution, on every expectation', async () => {
    for (const lesson of LESSONS) {
      for (const [index, task] of lessonTasks(lesson).entries()) {
        const result = await checkTask(
          checker,
          task.expectations,
          task.solution,
          environmentByName(lesson.environment),
        )
        const failed = result.results
          .filter((r) => !r.passed)
          .map((r) => `${r.expectation.kind}(${r.detail})`)
        expect(failed, `${lesson.slug} task ${index}`).toEqual([])
        expect(result.diagnostics.filter((d) => d.category === 'error'), `${lesson.slug} task ${index}`).toEqual([])
      }
    }
  }, 120_000)

  it('never writes a solution that trips its own forbidden patterns', async () => {
    // A `forbids` rule that the official solution breaks is a rule written wrong.
    for (const lesson of LESSONS) {
      for (const task of lessonTasks(lesson)) {
        for (const expectation of task.expectations) {
          if (expectation.kind !== 'forbids') continue
          expect(new RegExp(expectation.pattern).test(task.solution), `${lesson.slug}: ${expectation.pattern}`).toBe(
            false,
          )
        }
      }
    }
  })
})

describe('text keys', () => {
  it('asks for a title and a summary for every lesson', () => {
    for (const lesson of LESSONS) {
      const keys = lessonTextKeys(lesson)
      expect(keys).toContain(`lessons.${lesson.slug}.title`)
      expect(keys).toContain(`lessons.${lesson.slug}.summary`)
    }
  })

  it('never asks for the same key twice in one lesson', () => {
    for (const lesson of LESSONS) {
      const keys = lessonTextKeys(lesson)
      const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i)
      expect(duplicates, lesson.slug).toEqual([])
    }
  })
})
