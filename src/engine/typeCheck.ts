import ts from 'typescript'
import { ENTRY_LIB, GLOBALS_FILE, libFileName, loadLibFiles } from './libs'
import type { LessonEnvironment } from './environments'

/**
 * Type-checking lesson code with the real TypeScript compiler.
 *
 * The alternative was to store the expected error text alongside each lesson and print it
 * when the learner's code looked wrong. That would be a course about my predictions rather
 * than about TypeScript: it could not react to code I did not anticipate, which is most of
 * what a learner types. So the actual compiler runs here, and every message on screen is
 * one `tsc` produced.
 *
 * The cost is honest and bounded: the compiler is about 3.5 MB of JavaScript, near 1 MB
 * over the wire compressed, so it is imported lazily and the lesson text is readable
 * before it arrives.
 */

export const LESSON_FILE = 'lesson.ts'

/**
 * Where a lesson's environment declarations are mounted.
 *
 * A separate file, and a `.d.ts` one, for two reasons. Declaration files are exempt from
 * `moduleDetection: "force"`, so the names in it stay global and lesson code sees them
 * without an import. And because it is not the lesson file, an error inside the declarations
 * can never be reported on a line the learner wrote.
 */
export const ENVIRONMENT_FILE = 'environment.d.ts'

export type DiagnosticCategory = 'error' | 'warning' | 'suggestion' | 'message'

export interface Diagnostic {
  /** The `TS2339` number, without the prefix. Lessons assert on this, not on the text. */
  code: number
  message: string
  /** 1-based, to match what every editor shows. */
  line: number
  column: number
  length: number
  category: DiagnosticCategory
}

export interface RunResult {
  logs: string[]
  /** The message of whatever the code threw, if it threw. */
  error: string | null
}

export interface Checker {
  /**
   * The compiler's view of `source`.
   *
   * `environment` adds ambient declarations for the lesson's world — see `environments.ts`.
   * Omitted, the lesson sees the language and `console`, and nothing else.
   */
  check(source: string, environment?: LessonEnvironment): Diagnostic[]
  run(source: string, environment?: LessonEnvironment): Promise<RunResult>
}

/**
 * The compiler settings the whole course is taught under.
 *
 * `strict` is on, and is not negotiable: `strictNullChecks` in particular is the
 * difference between TypeScript as a type system and TypeScript as decoration. A course
 * that taught the loose mode would have to re-teach every lesson later.
 */
export const LESSON_COMPILER_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleDetection: ts.ModuleDetectionKind.Force,
  lib: [ENTRY_LIB],
  strict: true,
  noEmit: true,
  // Off deliberately: an unused variable is normal in a half-finished exercise, and
  // flagging it would bury the error the lesson is actually about.
  noUnusedLocals: false,
  noUnusedParameters: false,
  skipLibCheck: true,
}

const CATEGORY: Record<ts.DiagnosticCategory, DiagnosticCategory> = {
  [ts.DiagnosticCategory.Error]: 'error',
  [ts.DiagnosticCategory.Warning]: 'warning',
  [ts.DiagnosticCategory.Suggestion]: 'suggestion',
  [ts.DiagnosticCategory.Message]: 'message',
}

function toDiagnostic(diagnostic: ts.Diagnostic): Diagnostic {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
  const category = CATEGORY[diagnostic.category]

  if (!diagnostic.file || diagnostic.start === undefined) {
    return { code: diagnostic.code, message, line: 1, column: 1, length: 0, category }
  }

  const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start)
  return {
    code: diagnostic.code,
    message,
    line: line + 1,
    column: character + 1,
    length: diagnostic.length ?? 0,
    category,
  }
}

/**
 * Loads the libs, then returns a checker that runs synchronously.
 *
 * The split matters: `ts.CompilerHost.getSourceFile` is synchronous, so nothing can be
 * fetched once checking has started. Everything the compiler might ask for has to be in
 * memory first.
 */
export async function createChecker(): Promise<Checker> {
  const libs = await loadLibFiles()

  let source = ''
  let version = 0

  // The environment is versioned separately from the lesson. A page can check several
  // snippets, and the test suite checks every lesson in turn, so this text does change
  // between calls; if its version did not move with it the language service would keep
  // serving the previous world's declarations and report errors about the wrong one.
  let environmentSource = ''
  let environmentVersion = 0

  /**
   * A language service rather than a fresh `Program` per check.
   *
   * `ts.createProgram` re-creates the type checker every time, which costs a few hundred
   * milliseconds whatever is being checked — almost all of it spent on the standard library
   * rather than on the handful of lines a learner wrote. A language service keeps the
   * program and re-uses everything that did not change, so only the edited file is
   * re-checked. On a lesson page that renders several examples, and on a phone, that is the
   * difference between usable and not.
   */
  /** The text of any file the compiler may ask for, or `undefined` if there is no such file. */
  function textOf(fileName: string): string | undefined {
    const name = libFileName(fileName)
    if (name === LESSON_FILE) return source
    if (name === ENVIRONMENT_FILE) return environmentSource
    return libs.get(name)
  }

  const host: ts.LanguageServiceHost = {
    getScriptFileNames: () => [LESSON_FILE, GLOBALS_FILE, ENVIRONMENT_FILE],
    getScriptVersion: (fileName) => {
      const name = libFileName(fileName)
      if (name === LESSON_FILE) return String(version)
      if (name === ENVIRONMENT_FILE) return String(environmentVersion)
      return '1'
    },
    getScriptSnapshot: (fileName) => {
      const text = textOf(fileName)
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text)
    },
    getCompilationSettings: () => LESSON_COMPILER_OPTIONS,
    getDefaultLibFileName: () => ENTRY_LIB,
    getCurrentDirectory: () => '/',
    fileExists: (fileName) => textOf(fileName) !== undefined,
    readFile: textOf,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  }

  const service = ts.createLanguageService(host, ts.createDocumentRegistry())

  function check(next: string, environment?: LessonEnvironment): Diagnostic[] {
    source = next
    version += 1

    const declarations = environment?.declarations ?? ''
    if (declarations !== environmentSource) {
      environmentSource = declarations
      environmentVersion += 1
    }

    return [...service.getSyntacticDiagnostics(LESSON_FILE), ...service.getSemanticDiagnostics(LESSON_FILE)]
      .map(toDiagnostic)
      .sort((a, b) => a.line - b.line || a.column - b.column)
  }

  async function run(source: string, environment?: LessonEnvironment): Promise<RunResult> {
    const logs: string[] = []
    const record = (...values: unknown[]) => logs.push(values.map(format).join(' '))
    const consoleStub = { log: record, error: record, warn: record, info: record, table: record }

    const js = ts.transpileModule(source, {
      compilerOptions: { ...LESSON_COMPILER_OPTIONS, module: ts.ModuleKind.CommonJS, noEmit: false },
    }).outputText

    // Built fresh per run, so a lesson that leaves a file written or an input half-read
    // starts clean the next time Run is pressed. The names become parameters of the wrapper
    // function below, which is how the lesson's free references resolve to them.
    const provided = environment?.create() ?? {}
    const names = Object.keys(provided)

    try {
      // Wrapped in an async function so a lesson can use top-level `await`. `exports` and
      // `require` are stubs: the CommonJS output references `exports` for any `export`, and
      // a lesson that tries to import something should be told so, not fail cryptically.
      const body = `"use strict"; return (async () => {\n${js}\n})();`
      const factory = new Function('console', 'exports', 'require', ...names, body)
      const stubRequire = (name: string) => {
        throw new Error(`Lessons run on their own, with no modules to import (tried to import "${name}")`)
      }
      await factory(consoleStub, {}, stubRequire, ...names.map((name) => provided[name]))
      return { logs, error: null }
    } catch (err) {
      return { logs, error: err instanceof Error ? err.message : String(err) }
    }
  }

  return { check, run }
}

/** Renders a logged value the way a console would, so an object does not print as `[object Object]`. */
function format(value: unknown): string {
  if (typeof value === 'string') return value
  if (value === undefined) return 'undefined'
  if (typeof value === 'bigint') return `${value}n`
  if (typeof value === 'function') return value.name ? `[Function: ${value.name}]` : '[Function]'
  try {
    return JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? `${v}n` : v)) ?? String(value)
  } catch {
    return String(value)
  }
}

/** The `TS2339`-style label, for showing a code next to a message. */
export function diagnosticLabel(diagnostic: Diagnostic): string {
  return `TS${diagnostic.code}`
}
