import { beforeAll, describe, expect, it } from 'vitest'
import { createChecker, type Checker } from './typeCheck'

let checker: Checker

// Built once: loading and parsing the lib files is the expensive part, and the checker is
// stateless between calls.
beforeAll(async () => {
  checker = await createChecker()
}, 60_000)

const codes = (source: string) => checker.check(source).map((d) => d.code)

describe('check', () => {
  it('accepts correct code', () => {
    expect(checker.check('const greeting: string = "hello"')).toEqual([])
  })

  it('knows the standard library, so string methods are not errors', () => {
    expect(checker.check('const shout = "hello".toUpperCase()')).toEqual([])
  })

  it('reports assigning a number to a string', () => {
    const [error] = checker.check('const greeting: string = 42')
    expect(error.code).toBe(2322)
    expect(error.message).toContain("Type 'number' is not assignable to type 'string'")
  })

  it('locates the error on the right line and column, 1-based', () => {
    const [error] = checker.check('const a = 1\nconst b: string = a\n')
    expect(error.line).toBe(2)
    expect(error.column).toBe(7)
  })

  it('reports a property that does not exist on a union until it is narrowed', () => {
    expect(codes('function f(x: string | number) { return x.toUpperCase() }')).toEqual([2339])
  })

  it('accepts the same code once it is narrowed', () => {
    const source = `
function f(x: string | number) {
  if (typeof x === 'string') return x.toUpperCase()
  return x.toFixed(2)
}`
    expect(checker.check(source)).toEqual([])
  })

  it('enforces strictNullChecks, which the whole course depends on', () => {
    expect(codes('function f(name?: string) { return name.length }')).toEqual([18048])
  })

  it('reports a syntax error as well as a type error', () => {
    expect(checker.check('const x: = ').length).toBeGreaterThan(0)
  })

  it('reports an implicit any, since strict is on', () => {
    expect(codes('function f(x) { return x }')).toEqual([7006])
  })

  it('returns an empty list rather than throwing on empty input', () => {
    expect(checker.check('')).toEqual([])
  })

  it('sorts several errors by position', () => {
    const source = 'const a: string = 1\nconst b: number = "two"\n'
    expect(checker.check(source).map((d) => d.line)).toEqual([1, 2])
  })

  it('checks generics, not just simple assignments', () => {
    const source = `
function first<T>(items: T[]): T | undefined { return items[0] }
const n: number = first([1, 2, 3])`
    expect(codes(source)).toEqual([2322])
  })

  it('does not complain about unused variables, which half-finished exercises are full of', () => {
    expect(checker.check('const unused = 1')).toEqual([])
  })

  it('knows console, which lessons use to show a value', () => {
    expect(checker.check('console.log("hi")')).toEqual([])
  })

  it('does not leak state between checks', () => {
    expect(checker.check('const x: string = 1')).toHaveLength(1)
    expect(checker.check('const x: string = "ok"')).toEqual([])
  })
})

describe('run', () => {
  it('captures what the code logs', async () => {
    expect(await checker.run('console.log("hello")')).toEqual({ logs: ['hello'], error: null })
  })

  it('strips the types and runs the JavaScript underneath', async () => {
    const source = `
const double = (n: number): number => n * 2
console.log(double(21))`
    expect((await checker.run(source)).logs).toEqual(['42'])
  })

  it('formats an object instead of printing [object Object]', async () => {
    expect((await checker.run('console.log({ a: 1 })')).logs).toEqual(['{"a":1}'])
  })

  it('reports what the code threw without taking the page down', async () => {
    const result = await checker.run('throw new Error("boom")')
    expect(result.error).toBe('boom')
  })

  it('keeps the logs that happened before a throw', async () => {
    const result = await checker.run('console.log("first"); throw new Error("then")')
    expect(result).toEqual({ logs: ['first'], error: 'then' })
  })

  it('supports top-level await', async () => {
    const source = `
const value = await Promise.resolve(7)
console.log(value)`
    expect((await checker.run(source)).logs).toEqual(['7'])
  })

  it('explains that lessons cannot import modules', async () => {
    const result = await checker.run('import { readFile } from "fs"\nconsole.log(readFile)')
    expect(result.error).toContain('no modules to import')
  })

  it('runs code that would not type-check, because the two questions are separate', async () => {
    // Deliberate: a lesson may want to show that a type error does not mean broken
    // JavaScript. `tsc` reports it; the runtime does not care.
    const result = await checker.run('const n: number = "5" as unknown as number\nconsole.log(n + 1)')
    expect(result.logs).toEqual(['51'])
  })
})
