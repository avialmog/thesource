import type { Lesson } from './types'

export const objectShapes: Lesson = {
  slug: 'object-shapes',
  minutes: 15,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `interface Point {
  x: number
  y: number
}

function distance(p: Point) {
  return Math.sqrt(p.x ** 2 + p.y ** 2)
}

console.log(distance({ x: 3, y: 4 }))`,
    },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p2' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `interface Named { name: string }

class Dog {
  constructor(public name: string) {}
}

// Dog never mentions Named. It fits anyway, because the shape fits.
const n: Named = new Dog("Rex")
console.log(n.name)`,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `interface Options { width: number }

// An object literal may not carry properties the target does not declare.
const opts: Options = { width: 10, height: 20 }`,
      expectError: 2353,
    },
    { kind: 'prose', text: 'p5' },
    { kind: 'heading', text: 'h3' },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'example',
      caption: 'c4',
      code: `interface Config {
  readonly id: string     // set once, never reassigned
  retries?: number        // may be absent
}

const config: Config = { id: "main" }
config.id = "other"`,
      expectError: 2540,
    },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// Describe the shape this function needs, then annotate the parameter.
// It must accept the call below, and reject a book with no title.

function citation(book) {
  const year = book.year === undefined ? "n.d." : book.year
  return book.title + " (" + year + ")"
}

console.log(citation({ title: "Dune", year: 1965 }))
console.log(citation({ title: "Dune" }))`,
      solution: `interface Book {
  title: string
  year?: number
}

function citation(book: Book): string {
  const year = book.year === undefined ? "n.d." : book.year
  return book.title + " (" + year + ")"
}

console.log(citation({ title: "Dune", year: 1965 }))
console.log(citation({ title: "Dune" }))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bany\\b|@ts-', reason: 'escape' },
        { kind: 'logs', values: ['Dune (1965)', 'Dune (n.d.)'] },
      ],
    },
  ],
}

export const arraysAndTuples: Lesson = {
  slug: 'arrays-and-tuples',
  minutes: 12,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `const names: string[] = ["Ada", "Alan"]
const scores = [90, 85, 100]        // inferred: number[]
const mixed = ["Ada", 90]           // inferred: (string | number)[]

names.push(42)`,
      expectError: 2345,
    },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c2',
      code: `// A tuple fixes the length and the type at each position.
type Pair = [string, number]

const entry: Pair = ["age", 41]
const [key, value] = entry
console.log(key.toUpperCase(), value.toFixed(1))

const wrong: Pair = [41, "age"]`,
      expectError: 2322,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c3',
      code: `const loose = ["get", "post"]              // string[]
const exact = ["get", "post"] as const     // readonly ["get", "post"]

type Method = typeof exact[number]         // "get" | "post"
const m: Method = "patch"`,
      expectError: 2322,
    },
    { kind: 'prose', text: 'p4' },
    { kind: 'heading', text: 'h3' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `function sum(values: readonly number[]) {
  // values.push(1) would not compile: the signature promises not to touch it.
  return values.reduce((a, b) => a + b, 0)
}

console.log(sum([1, 2, 3]))`,
    },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// Type this so that each entry is a name and an age, in that order,
// and so that the misplaced entry below is rejected.
const people = [
  ["Ada", 36],
  ["Alan", 41],
]

for (const [name, age] of people) {
  console.log(name + " is " + age)
}`,
      solution: `const people: [string, number][] = [
  ["Ada", 36],
  ["Alan", 41],
]

for (const [name, age] of people) {
  console.log(name + " is " + age)
}`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bany\\b|@ts-', reason: 'escape' },
        { kind: 'typeOf', expression: 'people[0]', equals: '[string, number]' },
        { kind: 'logs', values: ['Ada is 36', 'Alan is 41'] },
      ],
    },
  ],
}
