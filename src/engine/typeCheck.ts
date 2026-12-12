import ts from 'typescript'
import { ENTRY_LIB, GLOBALS_FILE, libFileName, loadLibFiles } from './libs'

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
  check(source: string): Diagnostic[]
  run(source: string): Promise<RunResult>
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
  const host: ts.LanguageServiceHost = {
    getScriptFileNames: () => [LESSON_FILE, GLOBALS_FILE],
    getScriptVersion: (fileName) => (libFileName(fileName) === LESSON_FILE ? String(version) : '1'),
    getScriptSnapshot: (fileName) => {
      const name = libFileName(fileName)
      if (name === LESSON_FILE) return ts.ScriptSnapshot.fromString(source)
      const text = libs.get(name)
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text)
    },
    getCompilationSettings: () => LESSON_COMPILER_OPTIONS,
    getDefaultLibFileName: () => ENTRY_LIB,
    getCurrentDirectory: () => '/',
    fileExists: (fileName) => libFileName(fileName) === LESSON_FILE || libs.has(libFileName(fileName)),
    readFile: (fileName) => (libFileName(fileName) === LESSON_FILE ? source : libs.get(libFileName(fileName))),
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  }

  const service = ts.createLanguageService(host, ts.createDocumentRegistry())

  function check(next: string): Diagnostic[] {
    source = next
    version += 1

    return [...service.getSyntacticDiagnostics(LESSON_FILE), ...service.getSemanticDiagnostics(LESSON_FILE)]
      .map(toDiagnostic)
      .sort((a, b) => a.line - b.line || a.column - b.column)
  }

  async function run(source: string): Promise<RunResult> {
    const logs: string[] = []
    const record = (...values: unknown[]) => logs.push(values.map(format).join(' '))
    const consoleStub = { log: record, error: record, warn: record, info: record, table: record }

    const js = ts.transpileModule(source, {
      compilerOptions: { ...LESSON_COMPILER_OPTIONS, module: ts.ModuleKind.CommonJS, noEmit: false },
    }).outputText

    try {
      // Wrapped in an async function so a lesson can use top-level `await`. `exports` and
      // `require` are stubs: the CommonJS output references `exports` for any `export`, and
      // a lesson that tries to import something should be told so, not fail cryptically.
      const body = `"use strict"; return (async () => {\n${js}\n})();`
      const factory = new Function('console', 'exports', 'require', body)
      const stubRequire = (name: string) => {
        throw new Error(`Lessons run on their own, with no modules to import (tried to import "${name}")`)
      }
      await factory(consoleStub, {}, stubRequire)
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
