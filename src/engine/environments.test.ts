import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'
import { ENVIRONMENTS, environmentByName, INPUT_SCRIPT } from './environments'
import { createChecker, type Checker } from './typeCheck'
import { LESSONS } from '../lessons/catalog'

/**
 * The environments, checked against themselves.
 *
 * An environment is two halves that have to agree: declarations the compiler reads, and
 * implementations the code runs against. Nothing in the language ties them together — the
 * declarations are text, and the values are injected by name — so a typo in either half
 * produces the worst failure this project can have: code that type-checks, runs, and throws
 * `advanceFrames is not defined`. The learner has no way to tell that the tool is at fault
 * rather than their code, so the agreement is tested rather than trusted.
 */

const names = Object.keys(ENVIRONMENTS)

/**
 * The value names a declaration file introduces.
 *
 * Types are excluded on purpose: an `interface` exists only at compile time, so there is
 * nothing for the runtime half to provide, and demanding one would be wrong.
 */
function declaredValueNames(declarations: string): string[] {
  const file = ts.createSourceFile('environment.d.ts', declarations, ts.ScriptTarget.Latest, true)
  const found: string[] = []

  for (const statement of file.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      found.push(statement.name.text)
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) found.push(declaration.name.text)
      }
    }
  }

  return found.sort()
}

describe('environments', () => {
  it.each(names)('declares exactly the values %s provides at run time', (name) => {
    const environment = ENVIRONMENTS[name]
    const declared = declaredValueNames(environment.declarations)
    const provided = Object.keys(environment.create()).sort()

    expect(provided, `${name}: declared but not provided`).toEqual(declared)
  })

  it.each(names)('declares %s without any error of its own', (name) => {
    // A declaration file with a mistake in it reports that mistake against whatever lesson
    // happens to be open, on a line the learner did not write.
    const file = ts.createSourceFile(
      'environment.d.ts',
      ENVIRONMENTS[name].declarations,
      ts.ScriptTarget.Latest,
      true,
    )
    // @ts-expect-error parseDiagnostics is internal, and is the only way to see syntax
    // errors without building a whole program for a file that imports nothing.
    expect(file.parseDiagnostics, name).toEqual([])
  })

  it.each(names)('hands %s fresh state on every run, so one run cannot affect the next', (name) => {
    const environment = ENVIRONMENTS[name]
    const first = environment.create()
    const second = environment.create()

    for (const key of Object.keys(first)) {
      expect(second[key], `${name}.${key}`).not.toBe(first[key])
    }
  })

  it('looks an environment up by name, and tolerates a lesson without one', () => {
    expect(environmentByName('animation')).toBe(ENVIRONMENTS.animation)
    expect(environmentByName(undefined)).toBeUndefined()
    expect(environmentByName('no-such-environment')).toBeUndefined()
  })

  it('names an environment that exists, for every lesson that names one', () => {
    for (const lesson of LESSONS) {
      if (lesson.environment === undefined) continue
      expect(Object.keys(ENVIRONMENTS), lesson.slug).toContain(lesson.environment)
    }
  })

  it('runs out of input rather than repeating the last line', () => {
    // The lesson on input is built on readLine() returning null at the end. If it returned
    // the last line forever, the exercise would loop and the lesson would be teaching a
    // guarantee the environment does not keep.
    const { readLine } = ENVIRONMENTS.input.create() as { readLine: () => string | null }

    for (const line of INPUT_SCRIPT) expect(readLine()).toBe(line)
    expect(readLine()).toBeNull()
    expect(readLine()).toBeNull()
  })
})

describe('environments and the compiler', () => {
  let checker: Checker

  beforeAll(async () => {
    checker = await createChecker()
  }, 60_000)

  it.each(LESSONS.filter((lesson) => lesson.environment !== undefined).map((lesson) => lesson.slug))(
    'actually needs its environment: %s',
    (slug) => {
      // The point of this one is to catch an environment that is not doing anything. If a
      // lesson's own solution compiles *without* the declarations, then either the lesson is
      // not using them or they are being supplied from somewhere else — and in both cases
      // the test above that checks the solution compiles would pass while proving nothing.
      const lesson = LESSONS.find((l) => l.slug === slug)!
      const task = lesson.blocks.find((block) => block.kind === 'task')
      expect(task, slug).toBeDefined()
      if (task?.kind !== 'task') return

      const withoutEnvironment = checker.check(task.solution).filter((d) => d.category === 'error')
      expect(withoutEnvironment.length, `${slug} compiles with no environment at all`).toBeGreaterThan(0)

      const withEnvironment = checker
        .check(task.solution, environmentByName(lesson.environment))
        .filter((d) => d.category === 'error')
      expect(withEnvironment.map((d) => `TS${d.code}: ${d.message}`), slug).toEqual([])
    },
  )

  it('leaves a lesson with no environment unable to see any of those names', () => {
    // The other direction: the declarations must not leak into lessons that did not ask for
    // them, or the earlier lessons would quietly gain a vocabulary the course never taught.
    const errors = checker.check('requestAnimationFrame(() => {})\nreadLine()\nfiles.list()\nrunProcess("echo")')
    expect(errors.filter((d) => d.code === 2304).length).toBe(4)
  })
})
