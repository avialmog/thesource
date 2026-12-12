import type { Lesson } from './types'

export const unionsAndNarrowing: Lesson = {
  slug: 'unions-and-narrowing',
  minutes: 14,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// "a string or a number", as one type.
type Id = string | number

const a: Id = "u_1"
const b: Id = 42
const c: Id = true`,
      expectError: 2322,
    },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c2',
      code: `function label(id: string | number) {
  return id.toUpperCase()
}`,
      expectError: 2339,
    },
    { kind: 'prose', text: 'p3' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `function label(id: string | number) {
  if (typeof id === "string") {
    // Here, id is string. The check narrowed it.
    return id.toUpperCase()
  }
  // And here it is number — the only possibility left.
  return id.toFixed(0)
}

console.log(label("abc"), label(7))`,
    },
    { kind: 'prose', text: 'p5' },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'example',
      caption: 'c4',
      code: `function describe(value: string | string[] | null) {
  if (value === null) return "nothing"
  if (Array.isArray(value)) return value.length + " items"
  return value
}

console.log(describe(null), describe(["a", "b"]), describe("hi"))`,
    },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `function format(value: string | number) {
  // Return the string in upper case, or the number with exactly two decimals.
  return value
}

console.log(format("abc"))
console.log(format(7))`,
      solution: `function format(value: string | number): string {
  if (typeof value === "string") return value.toUpperCase()
  return value.toFixed(2)
}

console.log(format("abc"))
console.log(format(7))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bas\\b|\\bany\\b|@ts-', reason: 'escape' },
        { kind: 'typeOf', expression: 'format("x")', equals: 'string' },
        { kind: 'logs', values: ['ABC', '7.00'] },
      ],
    },
  ],
}

export const strictNull: Lesson = {
  slug: 'maybe-missing',
  minutes: 12,
  blocks: [
    { kind: 'prose', text: 'p1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c1',
      code: `function greet(name?: string) {
  return "Shalom, " + name.trim()
}`,
      expectError: 18048,
    },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `function greet(name?: string) {
  if (name === undefined) return "Shalom"
  return "Shalom, " + name.trim()
}

console.log(greet(), greet("  Ada  "))`,
    },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `function greet(name?: string) {
  // ?? supplies a value only when the left side is null or undefined.
  return "Shalom, " + (name ?? "friend")
}

console.log(greet(), greet("Ada"))`,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `function initial(name?: string) {
  // The ! says "trust me, this is not undefined". The compiler stops checking;
  // nothing checks it at runtime either.
  return name!.charAt(0)
}

console.log(initial())`,
    },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `interface User {
  name: string
  nickname?: string
}

function displayName(user: User) {
  // Prefer the nickname. Fall back to the name. Never return undefined.
  return user.nickname
}

console.log(displayName({ name: "Ada" }))
console.log(displayName({ name: "Ada", nickname: "A" }))`,
      solution: `interface User {
  name: string
  nickname?: string
}

function displayName(user: User): string {
  return user.nickname ?? user.name
}

console.log(displayName({ name: "Ada" }))
console.log(displayName({ name: "Ada", nickname: "A" }))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '!\\.|\\bas\\b|@ts-', reason: 'escape' },
        { kind: 'typeOf', expression: 'displayName({ name: "x" })', equals: 'string' },
        { kind: 'logs', values: ['Ada', 'A'] },
      ],
    },
  ],
}
