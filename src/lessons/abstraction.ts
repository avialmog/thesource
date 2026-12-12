import type { Lesson } from './types'

export const functions: Lesson = {
  slug: 'functions',
  minutes: 13,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// A function type: takes a string, returns a number.
type Length = (input: string) => number

const measure: Length = (input) => input.length
console.log(measure("shalom"))`,
    },
    { kind: 'prose', text: 'p2' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `const names = ["Ada", "Alan"]

// No annotation needed: map already knows what it passes in.
const lengths = names.map((name) => name.length)
console.log(lengths)`,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `function join(separator: string, ...parts: string[]): string {
  return parts.join(separator)
}

function repeat(text: string, times = 2): string {
  return text.repeat(times)
}

console.log(join("-", "a", "b", "c"))
console.log(repeat("ab"))`,
    },
    { kind: 'heading', text: 'h3' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `// A function that returns nothing has the return type void.
function log(message: string): void {
  console.log(message)
}

// A function that never returns at all has the return type never.
function fail(message: string): never {
  throw new Error(message)
}

log("ok")`,
    },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// Give this the type it deserves: it takes a list of words and a minimum
// length, and returns only the words at least that long. The minimum should
// default to 3.

const longWords = (words, minimum) => words.filter((w) => w.length >= minimum)

console.log(longWords(["a", "abc", "abcd"]))`,
      solution: `const longWords = (words: string[], minimum = 3): string[] =>
  words.filter((w) => w.length >= minimum)

console.log(longWords(["a", "abc", "abcd"]))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bany\\b|@ts-', reason: 'escape' },
        { kind: 'typeOf', expression: 'longWords(["a"])', equals: 'string[]' },
        { kind: 'logs', values: ['["abc","abcd"]'] },
      ],
    },
  ],
}

export const generics: Lesson = {
  slug: 'generics',
  minutes: 16,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// Written for strings. Correct, and useless for anything else.
function firstString(items: string[]): string | undefined {
  return items[0]
}

// Written for anything. Also correct, and it forgets what it was given.
function firstAny(items: any[]): any {
  return items[0]
}

const n = firstAny([1, 2, 3])
console.log(n.toUpperCase())`,
    },
    { kind: 'prose', text: 'p2' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `function first<T>(items: T[]): T | undefined {
  return items[0]
}

const a = first([1, 2, 3])        // number | undefined
const b = first(["x", "y"])       // string | undefined

console.log(a, b)`,
    },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `function first<T>(items: T[]): T | undefined {
  return items[0]
}

const value = first([1, 2, 3])
// Not a number yet: it might be undefined, and the compiler says so.
console.log(value.toFixed(1))`,
      expectError: 18048,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `// T is not "anything" — it is anything with a length.
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b
}

console.log(longest("abc", "de"))
console.log(longest([1, 2, 3], [1]))
console.log(longest(1, 2))`,
      expectError: 2345,
    },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// Make this work for any kind of array, keeping the element type.
// pluckLast(["a","b"]) must be string | undefined, not any.

function pluckLast(items) {
  return items[items.length - 1]
}

console.log(pluckLast([1, 2, 3]))
console.log(pluckLast(["a", "b"]))`,
      solution: `function pluckLast<T>(items: T[]): T | undefined {
  return items[items.length - 1]
}

console.log(pluckLast([1, 2, 3]))
console.log(pluckLast(["a", "b"]))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bany\\b|@ts-', reason: 'escape' },
        { kind: 'typeOf', expression: 'pluckLast(["a", "b"])', equals: 'string | undefined' },
        { kind: 'typeOf', expression: 'pluckLast([1])', equals: 'number | undefined' },
        { kind: 'logs', values: ['3', 'b'] },
      ],
    },
  ],
}
