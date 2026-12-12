/**
 * Loading the `.d.ts` files that describe JavaScript itself.
 *
 * A type checker is useless without them: with no `lib`, `"hello".toUpperCase()` is an
 * error, because nothing has said that strings have methods. TypeScript ships these as
 * plain text files, and this module hands them to the in-browser compiler.
 *
 * They are loaded lazily and only the ones actually needed. `lib.es2020.d.ts` is a list of
 * `/// <reference lib="..." />` lines pointing at a few dozen smaller files, so following
 * that chain from the entry point pulls in exactly the right set — and keeps working when
 * the TypeScript version changes the list, which hand-writing the names would not.
 *
 * The DOM is deliberately left out. It is the single largest lib file, and a course about
 * the type system has no use for `HTMLElement`. `console` is the one global that lessons do
 * want, so it is declared here instead — a small, stated environment rather than megabytes
 * of browser API.
 */

/** Lazy loaders, keyed by path. Vite turns each into its own fetched chunk. */
const LIB_SOURCES = import.meta.glob(
  [
    '/node_modules/typescript/lib/lib.*.d.ts',
    // The host-environment libs are excluded, not merely unused. The bundler emits a chunk
    // for every file the glob matches, and these three are 2.5 MB of it that nothing ever
    // fetches. Excluding them also makes the "no DOM" decision above enforced by the build
    // rather than left to convention: pointing ENTRY_LIB at a lib that pulls them in now
    // fails loudly in readLib instead of quietly shipping a browser API.
    '!/node_modules/typescript/lib/lib.dom*.d.ts',
    '!/node_modules/typescript/lib/lib.webworker*.d.ts',
    '!/node_modules/typescript/lib/lib.scripthost.d.ts',
  ],
  { query: '?raw', import: 'default' },
) as Record<string, () => Promise<string>>

/** The lib the lessons compile against. Everything else is pulled in by reference. */
export const ENTRY_LIB = 'lib.es2020.d.ts'

export const GLOBALS_FILE = 'globals.d.ts'

/**
 * Stands in for the slice of the host environment lessons are allowed to assume.
 *
 * Kept to what a lesson needs to show a value. Anything more would be teaching the browser
 * API rather than the language.
 */
export const GLOBALS_SOURCE = `
interface Console {
  log(...data: unknown[]): void;
  error(...data: unknown[]): void;
  warn(...data: unknown[]): void;
  info(...data: unknown[]): void;
  table(data: unknown): void;
}
declare var console: Console;
`

const REFERENCE_DIRECTIVE = /\/\/\/\s*<reference\s+lib\s*=\s*"([^"]+)"\s*\/>/g

const cache = new Map<string, string>()

function pathFor(fileName: string): string {
  return `/node_modules/typescript/lib/${fileName}`
}

/** Strips any directory the compiler may have prefixed, leaving `lib.es5.d.ts`. */
export function libFileName(path: string): string {
  const slash = path.lastIndexOf('/')
  return slash === -1 ? path : path.slice(slash + 1)
}

async function readLib(fileName: string): Promise<string> {
  const hit = cache.get(fileName)
  if (hit !== undefined) return hit

  const load = LIB_SOURCES[pathFor(fileName)]
  if (!load) {
    // Not a soft failure. A missing lib file does not produce a missing feature, it
    // produces a wrong error on a line the learner did not write, which is the most
    // confusing thing a teaching tool can do.
    throw new Error(`TypeScript lib file not found: ${fileName}`)
  }

  const text = await load()
  cache.set(fileName, text)
  return text
}

/**
 * Every lib file reachable from `entry`, by following its reference directives.
 *
 * Resolved breadth-first and deduplicated; the graph has diamonds in it (several libs
 * reference `lib.es5.d.ts`) and is not a tree.
 */
export async function loadLibFiles(entry: string = ENTRY_LIB): Promise<Map<string, string>> {
  const files = new Map<string, string>()
  const queue = [entry]

  while (queue.length > 0) {
    const fileName = queue.shift()!
    if (files.has(fileName)) continue

    const text = await readLib(fileName)
    files.set(fileName, text)

    for (const match of text.matchAll(REFERENCE_DIRECTIVE)) {
      queue.push(`lib.${match[1]}.d.ts`)
    }
  }

  files.set(GLOBALS_FILE, GLOBALS_SOURCE)
  return files
}
