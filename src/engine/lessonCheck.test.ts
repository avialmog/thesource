import { beforeAll, describe, expect, it } from 'vitest'
import { createChecker, type Checker } from './typeCheck'
import { checkTask, type Expectation } from './lessonCheck'

let checker: Checker

beforeAll(async () => {
  checker = await createChecker()
}, 60_000)

const mark = (expectations: Expectation[], source: string) => checkTask(checker, expectations, source)

describe('compiles', () => {
  it('passes on clean code', async () => {
    expect((await mark([{ kind: 'compiles' }], 'const n: number = 1')).passed).toBe(true)
  })

  it('fails when there is an error, and hands back the diagnostics', async () => {
    const result = await mark([{ kind: 'compiles' }], 'const n: number = "one"')
    expect(result.passed).toBe(false)
    expect(result.diagnostics[0].code).toBe(2322)
  })
})

describe('errors', () => {
  it('passes when the required error is present', async () => {
    const source = 'function f(x: string | number) { return x.toUpperCase() }'
    expect((await mark([{ kind: 'errors', code: 2339 }], source)).passed).toBe(true)
  })

  it('fails when the code compiles but the lesson wanted the error', async () => {
    expect((await mark([{ kind: 'errors', code: 2339 }], 'const n = 1')).passed).toBe(false)
  })

  it('fails when a different error is present', async () => {
    expect((await mark([{ kind: 'errors', code: 2339 }], 'const n: number = "s"')).passed).toBe(false)
  })
})

describe('forbids', () => {
  it('rejects silencing the error with `as any`', async () => {
    const expectations: Expectation[] = [
      { kind: 'compiles' },
      { kind: 'forbids', pattern: '\\bas\\s+any\\b', reason: 'as-any' },
    ]
    const result = await mark(expectations, 'const n: number = ("one" as any)')
    // It does compile — that is the whole problem with `as any`.
    expect(result.results[0].passed).toBe(true)
    expect(result.results[1].passed).toBe(false)
    expect(result.passed).toBe(false)
  })

  it('rejects a @ts-ignore comment', async () => {
    const expectations: Expectation[] = [{ kind: 'forbids', pattern: '@ts-(ignore|expect-error)', reason: 'suppressed' }]
    expect((await mark(expectations, '// @ts-ignore\nconst n: number = "one"')).passed).toBe(false)
  })

  it('passes when the pattern is absent', async () => {
    const expectations: Expectation[] = [{ kind: 'forbids', pattern: '\\bany\\b', reason: 'any' }]
    expect((await mark(expectations, 'const n: number = 1')).passed).toBe(true)
  })
})

describe('logs', () => {
  it('passes when the output matches', async () => {
    expect((await mark([{ kind: 'logs', values: ['42'] }], 'console.log(42)')).passed).toBe(true)
  })

  it('fails on different output, and reports what was actually logged', async () => {
    const result = await mark([{ kind: 'logs', values: ['42'] }], 'console.log(41)')
    expect(result.passed).toBe(false)
    expect(result.results[0].detail).toBe('41')
  })

  it('compares several lines in order', async () => {
    const expectations: Expectation[] = [{ kind: 'logs', values: ['a', 'b'] }]
    expect((await mark(expectations, 'console.log("a"); console.log("b")')).passed).toBe(true)
    expect((await mark(expectations, 'console.log("b"); console.log("a")')).passed).toBe(false)
  })

  it('does not judge the output of code that does not compile', async () => {
    const result = await mark([{ kind: 'logs', values: ['42'] }], 'const n: string = 42\nconsole.log(42)')
    expect(result.results[0]).toMatchObject({ passed: false, detail: 'errors' })
  })
})

describe('typeOf', () => {
  it('passes when the inferred type is exactly right', async () => {
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: 'name', equals: 'string' }]
    expect((await mark(expectations, 'const name = "ada"')).passed).toBe(false) // literal type, not string
    expect((await mark(expectations, 'let name = "ada"')).passed).toBe(true)
  })

  it('distinguishes a literal type from the widened one, which `let` vs `const` turns on', async () => {
    const literal: Expectation[] = [{ kind: 'typeOf', expression: 'n', equals: '42' }]
    expect((await mark(literal, 'const n = 42')).passed).toBe(true)
    expect((await mark(literal, 'let n = 42')).passed).toBe(false)
  })

  it('rejects a type that is merely assignable, not identical', async () => {
    // `string` is assignable to `string | number`, so an assignability check would pass
    // this. Exactness must reject it.
    const source = 'function pick(): string | number { return "ada" }'
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: 'pick()', equals: 'string' }]
    expect((await mark(expectations, source)).passed).toBe(false)
    const exact: Expectation[] = [{ kind: 'typeOf', expression: 'pick()', equals: 'string | number' }]
    expect((await mark(exact, source)).passed).toBe(true)
  })

  it('narrows a const by its initializer, which surprised me while writing this', async () => {
    // A declared union does not survive on a `const`: control-flow analysis narrows it to
    // the initializer's type at every use. Worth a lesson of its own.
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: 'value', equals: 'string' }]
    expect((await mark(expectations, 'const value: string | number = "ada"')).passed).toBe(true)
  })

  it('checks the return type of a function call', async () => {
    const source = 'function first<T>(items: T[]): T | undefined { return items[0] }\nconst got = first([1, 2])'
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: 'got', equals: 'number | undefined' }]
    expect((await mark(expectations, source)).passed).toBe(true)
  })

  it('probes an arbitrary expression, not only a variable', async () => {
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: '[1, 2].map(String)', equals: 'string[]' }]
    expect((await mark(expectations, '')).passed).toBe(true)
  })

  it('sees through a narrowing, which is the point of several lessons', async () => {
    const source = `
function describe_(x: string | number) {
  if (typeof x === 'number') return x
  return x.length
}`
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: 'describe_("a")', equals: 'number' }]
    expect((await mark(expectations, source)).passed).toBe(true)
  })

  it('does not judge the type in code that does not compile', async () => {
    const expectations: Expectation[] = [{ kind: 'typeOf', expression: 'n', equals: 'number' }]
    const result = await mark(expectations, 'const n: number = "one"')
    expect(result.results[0]).toMatchObject({ passed: false, detail: 'errors' })
  })
})

describe('checkTask', () => {
  it('reports every expectation in the order given, not just the first failure', async () => {
    const expectations: Expectation[] = [
      { kind: 'compiles' },
      { kind: 'logs', values: ['1'] },
      { kind: 'forbids', pattern: 'any', reason: 'any' },
    ]
    const result = await mark(expectations, 'console.log(1)')
    expect(result.results.map((r) => r.passed)).toEqual([true, true, true])
    expect(result.passed).toBe(true)
  })

  it('passes a task with no expectations, since nothing was asked', async () => {
    expect((await mark([], 'whatever is here')).passed).toBe(true)
  })
})
