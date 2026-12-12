import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Token } from '../engine/highlight'
import type { Checker } from '../engine/typeCheck'

/**
 * One compiler for the whole app.
 *
 * Creating a checker means loading TypeScript and parsing a few megabytes of `.d.ts`, so it
 * happens once and is shared. It is also imported dynamically: the lesson prose should be
 * readable immediately, and the compiler can arrive while the reader is still on the first
 * paragraph.
 */

export type CheckerState =
  | { status: 'loading' }
  /**
   * `tokenize` arrives with the checker because it is the same compiler: highlighting uses
   * TypeScript's scanner, so it cannot be available any earlier, and there is nothing to
   * gain from loading it separately.
   */
  | { status: 'ready'; checker: Checker; tokenize: (source: string) => Token[] }
  | { status: 'failed'; message: string }

const CheckerContext = createContext<CheckerState>({ status: 'loading' })

export function CheckerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CheckerState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        const [{ createChecker }, { tokenize }] = await Promise.all([
          import('../engine/typeCheck'),
          import('../engine/highlight'),
        ])
        const checker = await createChecker()
        if (!cancelled) setState({ status: 'ready', checker, tokenize })
      } catch (err) {
        if (!cancelled) setState({ status: 'failed', message: err instanceof Error ? err.message : String(err) })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return <CheckerContext.Provider value={state}>{children}</CheckerContext.Provider>
}

export function useChecker(): CheckerState {
  return useContext(CheckerContext)
}
