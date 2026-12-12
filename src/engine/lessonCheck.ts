import type { LessonEnvironment } from './environments'
import type { Checker, Diagnostic } from './typeCheck'

/**
 * Marking an exercise.
 *
 * Every expectation below is settled by the compiler or by running the code — never by
 * comparing the learner's text to my solution. There are many right answers to "make this
 * compile", and a course that accepted only the one I wrote would be teaching
 * mind-reading.
 */

export type Expectation =
  /** No errors at all. The usual goal. */
  | { kind: 'compiles' }
  /** This error must still be there. For lessons whose point is *why* something is rejected. */
  | { kind: 'errors'; code: number }
  /** Running it must log exactly these lines. */
  | { kind: 'logs'; values: string[] }
  /**
   * The source must not match this pattern.
   *
   * `as any` silences a type error without resolving it, and a learner who reaches for it
   * has skipped the lesson rather than finished it. The exercise says so out loud instead
   * of marking the attempt correct.
   */
  | { kind: 'forbids'; pattern: string; reason: string }
  /**
   * The source must match this pattern.
   *
   * Used sparingly, and only where the technique *is* the lesson — an exhaustiveness check
   * has to be written as a `never` assignment, and a solution that returns the right
   * strings without one has not learned the thing the exercise is for. Everywhere else,
   * what the code does is the test; how it is written is the learner's business.
   */
  | { kind: 'requires'; pattern: string; reason: string }
  /**
   * The inferred type of an expression must be *exactly* this type.
   *
   * Not "assignable to" — exactly. Inference is most of what makes TypeScript pleasant and
   * most of what surprises people coming from JavaScript, and assignability is too loose to
   * catch the surprises: `string` is assignable to `string | number`, so an assignability
   * check cannot tell a learner that their annotation widened the type.
   */
  | { kind: 'typeOf'; expression: string; equals: string }

export interface ExpectationResult {
  expectation: Expectation
  passed: boolean
  /** Why it failed, in terms of what the learner did. Empty when it passed. */
  detail: string
}

export interface TaskResult {
  passed: boolean
  diagnostics: Diagnostic[]
  results: ExpectationResult[]
}

/**
 * An exact-type assertion, in TypeScript's own type system.
 *
 * The two conditional types are identical apart from `A` and `B`, so they are mutually
 * assignable only when `A` and `B` are the same type — the deferred `T` stops the compiler
 * from reducing either side early, which is what makes this exact rather than bidirectional
 * assignability. It is a well-known trick and worth meeting: a later lesson uses it.
 *
 * The expression is bound to a `const` so that any expression can be probed, not just the
 * identifiers the `typeof` type operator accepts. It must be a `const` and not a function
 * return: an inferred return type *widens* literal types, so probing through one reports
 * `number` for `const n = 42` and destroys the very distinction the lessons on literal
 * types and on `const` versus `let` are about. A `const` keeps the literal type, which is
 * itself one of the things being taught.
 */
function typeAssertionHarness(expression: string, equals: string): string {
  return `
type __Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
const __subject = (${expression})
const __assertion: __Equals<typeof __subject, ${equals}> = true
`
}

function errorsOnly(diagnostics: Diagnostic[]): Diagnostic[] {
  return diagnostics.filter((d) => d.category === 'error')
}

async function evaluate(
  checker: Checker,
  expectation: Expectation,
  source: string,
  diagnostics: Diagnostic[],
  environment: LessonEnvironment | undefined,
): Promise<ExpectationResult> {
  const pass = { expectation, passed: true, detail: '' }
  const errors = errorsOnly(diagnostics)

  switch (expectation.kind) {
    case 'compiles': {
      if (errors.length === 0) return pass
      return { expectation, passed: false, detail: `${errors.length}` }
    }

    case 'errors': {
      if (errors.some((d) => d.code === expectation.code)) return pass
      return { expectation, passed: false, detail: `TS${expectation.code}` }
    }

    case 'forbids': {
      const matches = new RegExp(expectation.pattern).test(source)
      return matches ? { expectation, passed: false, detail: expectation.reason } : pass
    }

    case 'requires': {
      const matches = new RegExp(expectation.pattern).test(source)
      return matches ? pass : { expectation, passed: false, detail: expectation.reason }
    }

    case 'logs': {
      // Running code that does not compile is allowed, but reporting on its output is not
      // useful: the learner needs to fix the errors before the output means anything.
      if (errors.length > 0) return { expectation, passed: false, detail: 'errors' }
      const result = await checker.run(source, environment)
      if (result.error) return { expectation, passed: false, detail: result.error }
      const actual = result.logs.join('\n')
      const wanted = expectation.values.join('\n')
      return actual === wanted ? pass : { expectation, passed: false, detail: actual || '—' }
    }

    case 'typeOf': {
      if (errors.length > 0) return { expectation, passed: false, detail: 'errors' }
      const probed = checker.check(
        source + typeAssertionHarness(expectation.expression, expectation.equals),
        environment,
      )
      // Any error introduced by the harness means the two types are not identical. The
      // learner's own code already came back clean, so nothing else can be failing here.
      return errorsOnly(probed).length === 0 ? pass : { expectation, passed: false, detail: expectation.equals }
    }
  }
}

/** Marks an attempt: the compiler's view of it, and each expectation in order. */
export async function checkTask(
  checker: Checker,
  expectations: Expectation[],
  source: string,
  environment?: LessonEnvironment,
): Promise<TaskResult> {
  const diagnostics = checker.check(source, environment)
  const results: ExpectationResult[] = []

  for (const expectation of expectations) {
    results.push(await evaluate(checker, expectation, source, diagnostics, environment))
  }

  return { passed: results.every((r) => r.passed), diagnostics, results }
}
