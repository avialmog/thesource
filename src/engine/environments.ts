/**
 * The small, declared worlds that lessons about the outside world run in.
 *
 * Animation, input, files and processes are not TypeScript features. `requestAnimationFrame`
 * belongs to the browser, `fs.readFile` to Node, and neither exists here: the course runs
 * entirely in a page, with the DOM libs deliberately excluded and no module loader. So a
 * lesson that imported `fs` would not compile, and one that called the real
 * `requestAnimationFrame` could not be checked, because its output would depend on when the
 * compositor felt like running.
 *
 * Rather than haul in `lib.dom.d.ts` and pretend, each of those lessons gets an environment:
 * a handful of ambient declarations, plus implementations behind them that actually work. The
 * declarations are the part being taught — describing an API the compiler cannot see is
 * exactly what writing a `.d.ts` for an untyped library is — and the implementations are
 * deterministic, so an exercise can assert on output instead of hoping.
 *
 * The one rule that makes this safe is enforced by a test: every name declared here must
 * exist at run time, and every injected value must be declared. A mismatch would produce a
 * lesson that compiles and then throws `advanceFrames is not defined`, which is the worst
 * failure a teaching tool has, because the learner has no reason to suspect the tool.
 */

export interface LessonEnvironment {
  /**
   * Ambient declarations, compiled as a `.d.ts`.
   *
   * A declaration file stays a global script even under `moduleDetection: "force"`, which is
   * why these names are visible to lesson code without an import.
   */
  declarations: string
  /** Fresh values for one run. Called per run so no lesson can leak state into the next. */
  create(): Record<string, unknown>
}

/**
 * Frame-by-frame animation, driven by hand.
 *
 * The browser's own `requestAnimationFrame` is useless for teaching: it fires when it likes,
 * never at all in a headless check, and an exercise built on it could not state what its
 * output should be. Here the learner advances the clock themselves, so the same code always
 * prints the same thing — and the thing being taught, which is how to type a callback, a
 * handle and an easing function, is unaffected by who calls the callback.
 */
const animation: LessonEnvironment = {
  declarations: `
/** Asks for one frame. Returns a handle you can cancel with. */
declare function requestAnimationFrame(callback: (timeMs: number) => void): number
/** Cancels a frame that has not run yet. Cancelling an already-run handle does nothing. */
declare function cancelAnimationFrame(handle: number): void
/**
 * Runs \`count\` frames, 16 milliseconds apart.
 *
 * The browser does this for you about 60 times a second. In a lesson you do it yourself, so
 * the output is the same every time you press Run.
 */
declare function advanceFrames(count: number): void
`,
  create() {
    let nextHandle = 1
    let timeMs = 0
    // Pending callbacks, in request order. A frame runs only what was pending when it
    // started, so a callback that re-requests itself animates across frames instead of
    // looping forever inside one.
    let pending = new Map<number, (timeMs: number) => void>()

    return {
      requestAnimationFrame(callback: (timeMs: number) => void): number {
        const handle = nextHandle++
        pending.set(handle, callback)
        return handle
      },
      cancelAnimationFrame(handle: number): void {
        pending.delete(handle)
      },
      advanceFrames(count: number): void {
        for (let i = 0; i < count; i++) {
          const due = pending
          pending = new Map()
          timeMs += 16
          for (const callback of due.values()) callback(timeMs)
        }
      },
    }
  },
}

/** The lines `readLine` hands out, in order. Lesson prose quotes this, so it is exported. */
export const INPUT_SCRIPT: readonly string[] = ['12', 'not a number', '30', '']

/**
 * Reading input that may not be there, and may not be what you asked for.
 *
 * Input is where `strictNullChecks` stops being theory: the line after the last one is not a
 * string, and a program that assumes it is crashes on empty input. The script is fixed rather
 * than interactive so that an exercise can say what the output must be — and because the
 * lesson is about the types at the boundary, not about a prompt box.
 */
const input: LessonEnvironment = {
  declarations: `
/**
 * The next line of input, or \`null\` once the input has run out.
 *
 * The \`null\` is the point: there is no line after the last one, and the type says so.
 */
declare function readLine(): string | null
/** Asks a question, then reads one line. Returns \`null\` once the input has run out. */
declare function ask(question: string): string | null
`,
  create() {
    let at = 0
    const next = (): string | null => (at < INPUT_SCRIPT.length ? INPUT_SCRIPT[at++] : null)

    return {
      readLine: next,
      ask(question: string): string | null {
        void question
        return next()
      },
    }
  },
}

/**
 * Files, in memory, behind promises.
 *
 * Every interesting type question about file access survives the move in-memory: reading is
 * asynchronous so the return type is a `Promise`, a file that is not there is `null` rather
 * than a crash, and a failed read throws — which under `strict` makes the caught value
 * `unknown` and forces the learner to narrow it before using it. That last one is a real
 * TypeScript rule people meet for the first time in exactly this situation.
 */
const files: LessonEnvironment = {
  declarations: `
interface FileInfo {
  readonly path: string
  readonly size: number
}

declare const files: {
  /** The file's contents. Rejects if the file does not exist. */
  read(path: string): Promise<string>
  /** Writes the file, creating it if needed. */
  write(path: string, contents: string): Promise<void>
  /** Every path currently stored, sorted. */
  list(): Promise<string[]>
  /** Information about a file, or \`null\` if there is no such file. */
  info(path: string): Promise<FileInfo | null>
}
`,
  create() {
    const store = new Map<string, string>([
      ['/notes.txt', 'buy milk\ncall Ada\nship the thing'],
      ['/counts.txt', '12\n7\n30'],
    ])

    return {
      files: {
        async read(path: string): Promise<string> {
          const contents = store.get(path)
          if (contents === undefined) throw new Error(`no such file: ${path}`)
          return contents
        },
        async write(path: string, contents: string): Promise<void> {
          store.set(path, contents)
        },
        async list(): Promise<string[]> {
          return [...store.keys()].sort()
        },
        async info(path: string): Promise<{ path: string; size: number } | null> {
          const contents = store.get(path)
          return contents === undefined ? null : { path, size: contents.length }
        },
      },
    }
  },
}

/**
 * Running a command and dealing with how it went.
 *
 * A process result is the textbook case for a discriminated union, and the textbook case for
 * why a loose shape hurts: `{ code, stdout, stderr }` lets a caller read `stdout` from a run
 * that failed and `stderr` from one that succeeded, and both are meaningless. The exercise
 * turns the loose shape into a union, which is the same move the lesson on request state
 * makes — on purpose, so the pattern is recognised rather than met again.
 */
const processes: LessonEnvironment = {
  declarations: `
/** What a finished process left behind. \`code\` is 0 when it succeeded. */
interface ProcessResult {
  readonly code: number
  readonly stdout: string
  readonly stderr: string
}

/**
 * Runs a command and waits for it to finish.
 *
 * A command that fails is not an error here — it finishes with a non-zero \`code\`, the same
 * way a shell reports it. Only an unknown command rejects.
 */
declare function runProcess(command: string, args?: readonly string[]): Promise<ProcessResult>
`,
  create() {
    return {
      async runProcess(command: string, args: readonly string[] = []): Promise<{
        code: number
        stdout: string
        stderr: string
      }> {
        if (command === 'echo') {
          return { code: 0, stdout: args.join(' '), stderr: '' }
        }
        if (command === 'count') {
          return { code: 0, stdout: String(args.length), stderr: '' }
        }
        if (command === 'fail') {
          return { code: 1, stdout: '', stderr: 'it went wrong' }
        }
        throw new Error(`unknown command: ${command}`)
      },
    }
  },
}

/** Every environment a lesson may name, by key. */
export const ENVIRONMENTS: Record<string, LessonEnvironment> = {
  animation,
  input,
  files,
  processes,
}

export function environmentByName(name: string | undefined): LessonEnvironment | undefined {
  return name === undefined ? undefined : ENVIRONMENTS[name]
}
