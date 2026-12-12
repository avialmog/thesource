import type { Lesson } from './types'

export const whyTypes: Lesson = {
  slug: 'why-types',
  minutes: 8,
  blocks: [
    { kind: 'prose', text: 'p1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c1',
      code: `function total(price, quantity) {
  return price * quantity
}

total(10, 3)`,
      expectError: 7006,
    },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `function total(price: number, quantity: number): number {
  return price * quantity
}

total(10, "3")`,
      expectError: 2345,
    },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `const price: number = 10

// Nothing below this line knows the annotation above it existed.
console.log(typeof price)`,
    },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `function area(width, height) {
  return width * height
}

console.log(area(3, 4))`,
      solution: `function area(width: number, height: number): number {
  return width * height
}

console.log(area(3, 4))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bany\\b', reason: 'any' },
        { kind: 'typeOf', expression: 'area(3, 4)', equals: 'number' },
        { kind: 'logs', values: ['12'] },
      ],
    },
  ],
}

export const inference: Lesson = {
  slug: 'inference',
  minutes: 10,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// Both of these are typed. Only one of them says so.
const explicit: number = 10
const inferred = 10`,
    },
    { kind: 'prose', text: 'p2' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `const fixed = "ready"   // type: "ready"  — the literal itself
let changing = "ready"  // type: string   — because it can change

changing = "done"
fixed = "done"`,
      expectError: 2588,
    },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `// An annotation can only ever make the type *wider* than what was inferred.
const port = 8080                 // 8080
const widened: number = 8080      // number`,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `const city: string = "Haifa"
const population: number = 285000
const coastal: boolean = true

console.log(city, population, coastal)`,
      solution: `const city = "Haifa"
const population = 285000
const coastal = true

console.log(city, population, coastal)`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: ':\\s*(string|number|boolean)', reason: 'redundant' },
        { kind: 'typeOf', expression: 'city', equals: '"Haifa"' },
        { kind: 'typeOf', expression: 'population', equals: '285000' },
      ],
    },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'task',
      prompt: 't2',
      hint: 't2hint',
      starter: `// Make \`status\` hold exactly "idle" — not the wider \`string\`.
let status = "idle"`,
      solution: `const status = "idle"`,
      expectations: [{ kind: 'compiles' }, { kind: 'typeOf', expression: 'status', equals: '"idle"' }],
    },
  ],
}
