import type { Lesson } from './types'

export const discriminatedUnions: Lesson = {
  slug: 'discriminated-unions',
  minutes: 16,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// The shape every JavaScript codebase ends up with.
interface RequestState {
  loading: boolean
  data?: string
  error?: string
}

// Nothing here forbids this, and it means nothing.
const impossible: RequestState = { loading: true, data: "x", error: "y" }
console.log(impossible)`,
    },
    { kind: 'prose', text: 'p2' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; data: string }
  | { status: "failed"; error: string }

// The impossible state is now unsayable.
const bad: RequestState = { status: "done", error: "y" }`,
      expectError: 2353,
    },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; data: string }
  | { status: "failed"; error: string }

function render(state: RequestState): string {
  switch (state.status) {
    case "idle": return "Waiting to start"
    case "loading": return "Loading..."
    case "done": return state.data        // only here does data exist
    case "failed": return state.error     // only here does error exist
  }
}

console.log(render({ status: "done", data: "42" }))`,
    },
    { kind: 'prose', text: 'p5' },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'example',
      caption: 'c4',
      code: `type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "square"; side: number }

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle": return Math.PI * shape.radius ** 2
    // The square case is missing on purpose.
    default: {
      // Reachable, so shape is not never, so this line fails to compile.
      const unhandled: never = shape
      return unhandled
    }
  }
}

console.log(area({ kind: "circle", radius: 1 }))`,
      expectError: 2322,
    },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `type Event =
  | { type: "click"; x: number; y: number }
  | { type: "keypress"; key: string }
  | { type: "blur" }

// Return "click at 3,4" / "key a" / "blur".
// Add the never check in the default branch, so that adding a fourth
// kind of event to the type above breaks this function instead of
// silently falling through.
function describe(event: Event): string {
  return ""
}

console.log(describe({ type: "click", x: 3, y: 4 }))
console.log(describe({ type: "keypress", key: "a" }))
console.log(describe({ type: "blur" }))`,
      solution: `type Event =
  | { type: "click"; x: number; y: number }
  | { type: "keypress"; key: string }
  | { type: "blur" }

function describe(event: Event): string {
  switch (event.type) {
    case "click": return "click at " + event.x + "," + event.y
    case "keypress": return "key " + event.key
    case "blur": return "blur"
    default: {
      const unhandled: never = event
      return unhandled
    }
  }
}

console.log(describe({ type: "click", x: 3, y: 4 }))
console.log(describe({ type: "keypress", key: "a" }))
console.log(describe({ type: "blur" }))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: '\\bany\\b|@ts-', reason: 'escape' },
        { kind: 'requires', pattern: ':\\s*never\\b', reason: 'never' },
        { kind: 'logs', values: ['click at 3,4', 'key a', 'blur'] },
      ],
    },
  ],
}

export const unknownAndGuards: Lesson = {
  slug: 'any-unknown-and-guards',
  minutes: 15,
  blocks: [
    { kind: 'prose', text: 'p1' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// any switches the compiler off for this value, and for everything it touches.
const data: any = JSON.parse('{"name":"Ada"}')

console.log(data.naem.toUpperCase())   // no error. It will throw at runtime.`,
    },
    { kind: 'prose', text: 'p2' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `// unknown also holds anything — but it refuses to be used until you prove what it is.
const data: unknown = JSON.parse('{"name":"Ada"}')

console.log(data.name)`,
      expectError: 18046,
    },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `const value: unknown = "Ada"

if (typeof value === "string") {
  console.log(value.toUpperCase())
}`,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `interface User { name: string }

// The return type is the interesting part: "if this returns true, it is a User".
function isUser(value: unknown): value is User {
  return typeof value === "object" && value !== null && "name" in value
}

const parsed: unknown = JSON.parse('{"name":"Ada"}')

if (isUser(parsed)) {
  console.log(parsed.name)
}`,
    },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'example',
      caption: 'c5',
      code: `// A predicate is a promise the compiler cannot check. This one lies,
// and nothing stops it.
function isNumber(value: unknown): value is number {
  return true
}

const value: unknown = "not a number"
if (isNumber(value)) {
  console.log(value.toFixed(2))
}`,
    },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `interface Point { x: number; y: number }

// Write a type guard so the call below compiles and prints 3,4 — and so
// that a value of the wrong shape prints "not a point".
function isPoint(value: unknown) {
  return false
}

const raw: unknown = JSON.parse('{"x":3,"y":4}')

if (isPoint(raw)) {
  console.log(raw.x + "," + raw.y)
} else {
  console.log("not a point")
}`,
      solution: `interface Point { x: number; y: number }

function isPoint(value: unknown): value is Point {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { x?: unknown }).x === "number" &&
    typeof (value as { y?: unknown }).y === "number"
  )
}

const raw: unknown = JSON.parse('{"x":3,"y":4}')

if (isPoint(raw)) {
  console.log(raw.x + "," + raw.y)
} else {
  console.log("not a point")
}`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: ':\\s*any\\b|<any>|@ts-', reason: 'escape' },
        { kind: 'logs', values: ['3,4'] },
      ],
    },
  ],
}
