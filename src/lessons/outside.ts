import type { Lesson } from './types'

/**
 * Typing the world outside the language.
 *
 * These four lessons are the only ones whose subject is not a TypeScript feature. Frames,
 * input, files and processes belong to a browser or to Node, and the question they raise is
 * the one every real project hits on its first day: the interesting code talks to something
 * the compiler cannot see, so somebody has to describe it.
 *
 * Each lesson therefore runs against a declared environment (`engine/environments.ts`) rather
 * than a real API. That is not a limitation worked around — it is the subject. A learner who
 * reads those declarations has read a `.d.ts` for an untyped library, which is the skill, and
 * the implementations behind them are deterministic, so an exercise can state what the output
 * must be instead of depending on a compositor or a disk.
 */

export const animation: Lesson = {
  slug: 'animation',
  minutes: 16,
  environment: 'animation',
  blocks: [
    { kind: 'prose', text: 'p1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// Three frames, and the time each one happened at.
requestAnimationFrame((timeMs) => console.log("frame at " + timeMs))

advanceFrames(1)`,
    },
    { kind: 'prose', text: 'p3' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c2',
      code: `// The callback's parameter has no annotation, and does not need one: the type
// comes from requestAnimationFrame's own declaration. Hover it in a real editor
// and it says number.
requestAnimationFrame((timeMs) => {
  console.log(timeMs.toFixed(0))
})

advanceFrames(1)`,
    },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c3',
      code: `// Write the annotation yourself and you can get it wrong. Inference could not.
requestAnimationFrame((timeMs: string) => {
  console.log(timeMs.toUpperCase())
})`,
      expectError: 2345,
    },
    { kind: 'prose', text: 'p6' },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'example',
      caption: 'c4',
      code: `// An easing function is a number in, a number out. Naming the type says what the
// parameter means — it is a progress value from 0 to 1, not any old number.
type Easing = (progress: number) => number

const linear: Easing = (progress) => progress
const easeOut: Easing = (progress) => 1 - (1 - progress) * (1 - progress)

console.log(linear(0.5))
console.log(easeOut(0.5))`,
    },
    { kind: 'prose', text: 'p8' },
    {
      kind: 'example',
      caption: 'c5',
      code: `type Easing = (progress: number) => number

// Returning the wrong thing is caught where the mistake is, not where the value
// is finally used.
const broken: Easing = (progress) => progress > 0.5`,
      expectError: 2322,
    },
    { kind: 'heading', text: 'h3' },
    { kind: 'prose', text: 'p9' },
    {
      kind: 'example',
      caption: 'c6',
      code: `// The handle is a number, and cancelling is the whole reason it exists.
const handle: number = requestAnimationFrame(() => console.log("never runs"))
cancelAnimationFrame(handle)

advanceFrames(1)
console.log("done")`,
    },
    { kind: 'prose', text: 'p10' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `type Easing = (progress: number) => number

// Animate a value from 0 to 100 over 4 frames, printing the rounded value
// after each one.
//
// Fill in step() so that it requests the next frame until frame 4, and uses
// the easing function to turn "how far through" into the printed value.
// Progress on frame n is n / 4.
const easing: Easing = (progress) => progress

let frame = 0

function step() {
}

step()
advanceFrames(4)`,
      solution: `type Easing = (progress: number) => number

const easing: Easing = (progress) => progress

let frame = 0

function step() {
  frame += 1
  const progress = frame / 4
  console.log(Math.round(easing(progress) * 100))
  if (frame < 4) {
    requestAnimationFrame(step)
  }
}

step()
advanceFrames(4)`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: ':\\s*any\\b|<any>|as\\s+any\\b|@ts-', reason: 'escape' },
        { kind: 'requires', pattern: 'requestAnimationFrame', reason: 'frames' },
        { kind: 'logs', values: ['25', '50', '75', '100'] },
      ],
    },
  ],
}

export const takingInput: Lesson = {
  slug: 'taking-input',
  minutes: 18,
  environment: 'input',
  blocks: [
    { kind: 'prose', text: 'p1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// readLine() is string | null, so this does not compile. There is no line
// after the last one, and the type refuses to pretend otherwise.
const line = readLine()
console.log(line.toUpperCase())`,
      expectError: 18047,
    },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `const line = readLine()

if (line === null) {
  console.log("no input")
} else {
  // Inside this branch, line is string. Nothing was asserted; the check was enough.
  console.log(line.toUpperCase())
}`,
    },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `// The dangerous part: this compiles, and it is wrong.
// Number("not a number") is NaN, and NaN is a number as far as the type system
// is concerned. The type says nothing is wrong, because nothing is, by its rules.
const raw = readLine()
const value = Number(raw)

console.log(value + 1)`,
    },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `// So the check has to be written, and its result has to be in the type.
function parseCount(text: string): number | null {
  const value = Number(text)
  return Number.isInteger(value) && value >= 0 ? value : null
}

console.log(parseCount("12"))
console.log(parseCount("not a number"))`,
    },
    { kind: 'prose', text: 'p6' },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'example',
      caption: 'c5',
      code: `// null says it failed. It does not say why, and the caller often needs to know.
type Parsed =
  | { ok: true; value: number }
  | { ok: false; reason: "empty" | "not a number" | "negative" }

function parse(text: string): Parsed {
  if (text.trim() === "") return { ok: false, reason: "empty" }
  const value = Number(text)
  if (!Number.isFinite(value)) return { ok: false, reason: "not a number" }
  if (value < 0) return { ok: false, reason: "negative" }
  return { ok: true, value }
}

const result = parse("30")
// value exists only on the ok branch, so this is the only place it can be read.
console.log(result.ok ? result.value : result.reason)`,
    },
    { kind: 'prose', text: 'p8' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// The input is four lines: "12", "not a number", "30", and an empty line.
//
// Read them all and print one line for each:
//   "12 ok", "not a number rejected", "30 ok", " rejected"
// then "end" when the input runs out.
//
// Give classify() a return type that makes the two outcomes distinguishable,
// and do not let a NaN through as a number.
function classify(line: string) {
}

// Keep reading until readLine() runs out.
while (true) {
  const line = readLine()
  break
}`,
      solution: `type Checked =
  | { ok: true; value: number }
  | { ok: false }

function classify(line: string): Checked {
  const value = Number(line)
  if (line.trim() === "" || !Number.isFinite(value)) return { ok: false }
  return { ok: true, value }
}

while (true) {
  const line = readLine()
  if (line === null) {
    console.log("end")
    break
  }
  const checked = classify(line)
  console.log(line + (checked.ok ? " ok" : " rejected"))
}`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: ':\\s*any\\b|<any>|as\\s+any\\b|!\\.|@ts-', reason: 'escape' },
        { kind: 'logs', values: ['12 ok', 'not a number rejected', '30 ok', ' rejected', 'end'] },
      ],
    },
  ],
}

export const workingWithFiles: Lesson = {
  slug: 'working-with-files',
  minutes: 18,
  environment: 'files',
  blocks: [
    { kind: 'prose', text: 'p1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c1',
      code: `// read returns a Promise<string>, so the value is not a string until it is awaited.
const contents = await files.read("/notes.txt")
console.log(contents)`,
    },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `// Forget the await and the mistake is caught immediately: a Promise has no split.
const contents = files.read("/notes.txt")
console.log(contents.split("\\n").length)`,
      expectError: 2339,
    },
    { kind: 'prose', text: 'p4' },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c3',
      code: `// An async function's return type is always a Promise. Annotating it as the plain
// value is the most common mistake here.
async function lineCount(path: string): Promise<number> {
  const contents = await files.read(path)
  return contents.split("\\n").length
}

console.log(await lineCount("/notes.txt"))`,
    },
    {
      kind: 'example',
      caption: 'c4',
      code: `// The same function, annotated as if it were synchronous.
async function lineCount(path: string): number {
  const contents = await files.read(path)
  return contents.split("\\n").length
}`,
      expectError: 1064,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'example',
      caption: 'c5',
      code: `// info() says "or null" rather than throwing, so the check is unavoidable.
const found = await files.info("/notes.txt")
const missing = await files.info("/nope.txt")

console.log(found === null ? "missing" : found.size)
console.log(missing === null ? "missing" : missing.size)`,
    },
    { kind: 'prose', text: 'p7' },
    { kind: 'heading', text: 'h3' },
    { kind: 'prose', text: 'p8' },
    {
      kind: 'example',
      caption: 'c6',
      code: `// Under strict, a caught value is unknown — because anything can be thrown, not
// just an Error. So this does not compile.
try {
  await files.read("/nope.txt")
} catch (err) {
  console.log(err.message)
}`,
      expectError: 18046,
    },
    { kind: 'prose', text: 'p9' },
    {
      kind: 'example',
      caption: 'c7',
      code: `try {
  await files.read("/nope.txt")
} catch (err) {
  // Narrow it like any other unknown. The else branch is not paranoia: a thrown
  // string is legal JavaScript, and this is where it would arrive.
  console.log(err instanceof Error ? err.message : "something else was thrown")
}`,
    },
    { kind: 'prose', text: 'p10' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// /counts.txt holds the lines "12", "7" and "30".
//
// Write sum(path) so it adds the numbers in a file and returns the total, and
// returns 0 for a file that does not exist — without letting the thrown value
// through untyped.
//
// Then write the total to /total.txt and print it back from there.
function sum(path: string) {
}

console.log(await sum("/counts.txt"))
console.log(await sum("/nope.txt"))`,
      solution: `async function sum(path: string): Promise<number> {
  try {
    const contents = await files.read(path)
    let total = 0
    for (const line of contents.split("\\n")) {
      total += Number(line)
    }
    return total
  } catch (err) {
    if (err instanceof Error) return 0
    throw err
  }
}

const total = await sum("/counts.txt")
await files.write("/total.txt", String(total))

console.log(await files.read("/total.txt"))
console.log(await sum("/nope.txt"))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: ':\\s*any\\b|<any>|as\\s+any\\b|@ts-', reason: 'escape' },
        { kind: 'requires', pattern: 'files\\.write', reason: 'write' },
        { kind: 'logs', values: ['49', '0'] },
      ],
    },
  ],
}

export const runningProcesses: Lesson = {
  slug: 'running-processes',
  minutes: 16,
  environment: 'processes',
  blocks: [
    { kind: 'prose', text: 'p1' },
    { kind: 'prose', text: 'p2' },
    {
      kind: 'example',
      caption: 'c1',
      code: `const result = await runProcess("echo", ["hello", "world"])

console.log(result.code)
console.log(result.stdout)`,
    },
    { kind: 'prose', text: 'p3' },
    {
      kind: 'example',
      caption: 'c2',
      code: `// readonly on the parameter is a promise to the caller: their array will not be
// modified. Breaking it is caught inside the function, where the mistake is.
function describe(command: string, args: readonly string[]): string {
  args.push("--verbose")
  return command + " " + args.join(" ")
}`,
      expectError: 2339,
    },
    { kind: 'heading', text: 'h1' },
    { kind: 'prose', text: 'p4' },
    {
      kind: 'example',
      caption: 'c3',
      code: `// The shape the API gives you lets every caller read the wrong half of it.
const result = await runProcess("fail")

// Both of these compile. One of them is always meaningless.
console.log("output: " + result.stdout)
console.log("error: " + result.stderr)`,
    },
    { kind: 'prose', text: 'p5' },
    {
      kind: 'example',
      caption: 'c4',
      code: `type Outcome =
  | { ok: true; output: string }
  | { ok: false; code: number; error: string }

async function attempt(command: string, args: readonly string[] = []): Promise<Outcome> {
  const result = await runProcess(command, args)
  return result.code === 0
    ? { ok: true, output: result.stdout }
    : { ok: false, code: result.code, error: result.stderr }
}

const outcome = await attempt("fail")

// error is now unreadable on a success, and output unreadable on a failure.
console.log(outcome.ok ? outcome.output : outcome.code + ": " + outcome.error)`,
    },
    { kind: 'prose', text: 'p6' },
    {
      kind: 'example',
      caption: 'c5',
      code: `type Outcome =
  | { ok: true; output: string }
  | { ok: false; code: number; error: string }

const outcome: Outcome = { ok: true, output: "fine" }

// Reading the failure fields without checking is now the error it always was.
console.log(outcome.error)`,
      expectError: 2339,
    },
    { kind: 'heading', text: 'h2' },
    { kind: 'prose', text: 'p7' },
    {
      kind: 'example',
      caption: 'c6',
      code: `// A command that is not recognised rejects rather than returning a code, so a
// wrapper that only inspects result.code would miss it entirely.
try {
  await runProcess("definitely-not-a-command")
} catch (err) {
  console.log(err instanceof Error ? err.message : "unknown failure")
}`,
    },
    { kind: 'prose', text: 'p8' },
    {
      kind: 'task',
      prompt: 't1',
      hint: 't1hint',
      starter: `// runProcess knows three commands: echo (prints its arguments), count (prints
// how many it got) and fail (exits 1 with "it went wrong" on stderr). Anything
// else throws.
//
// Give attempt() a return type that makes the three outcomes — succeeded, ran
// and failed, could not run — impossible to confuse. Then write render() so the
// three calls below print:
//   "ok a b" / "failed 1 it went wrong" / "could not run"
async function attempt(command: string, args: readonly string[] = []) {
}

function render(outcome: unknown): string {
  return ""
}

console.log(render(await attempt("echo", ["a", "b"])))
console.log(render(await attempt("fail")))
console.log(render(await attempt("nope")))`,
      solution: `type Outcome =
  | { kind: "ok"; output: string }
  | { kind: "failed"; code: number; error: string }
  | { kind: "could not run" }

async function attempt(command: string, args: readonly string[] = []): Promise<Outcome> {
  try {
    const result = await runProcess(command, args)
    if (result.code === 0) return { kind: "ok", output: result.stdout }
    return { kind: "failed", code: result.code, error: result.stderr }
  } catch {
    return { kind: "could not run" }
  }
}

function render(outcome: Outcome): string {
  switch (outcome.kind) {
    case "ok": return "ok " + outcome.output
    case "failed": return "failed " + outcome.code + " " + outcome.error
    case "could not run": return "could not run"
    default: {
      const unhandled: never = outcome
      return unhandled
    }
  }
}

console.log(render(await attempt("echo", ["a", "b"])))
console.log(render(await attempt("fail")))
console.log(render(await attempt("nope")))`,
      expectations: [
        { kind: 'compiles' },
        { kind: 'forbids', pattern: ':\\s*any\\b|<any>|as\\s+any\\b|@ts-', reason: 'escape' },
        { kind: 'logs', values: ['ok a b', 'failed 1 it went wrong', 'could not run'] },
      ],
    },
  ],
}
