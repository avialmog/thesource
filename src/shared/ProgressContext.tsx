import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  clearProgress,
  EMPTY_PROGRESS,
  readProgress,
  withLastLesson,
  withTaskCleared,
  withTaskPassed,
  withTaskSource,
  writeProgress,
  type Progress,
} from './progress'

/**
 * The learner's progress, held in React and mirrored to `localStorage`.
 *
 * Reading happens once, lazily, in `useState`'s initialiser rather than in an effect — an
 * effect would render the page once with no progress and then again with it, and the visible
 * result of that is a lesson card flashing from unfinished to finished, and an editor showing
 * the starter code for a moment before the learner's own work replaces it. The second one
 * looks exactly like losing your work.
 *
 * Writing is debounced, because the editor's contents are saved as they are typed and
 * `localStorage` is synchronous: a write on every keystroke is work done on the main thread
 * between a key press and the character appearing, which is the one place a phone cannot
 * afford it. The delay is covered by a flush when the page is hidden, which is when a tab is
 * closed, an app is switched away from, or a phone browser is put in the background — so the
 * last thing typed is saved even though the timer never fired.
 */

interface ProgressApi {
  progress: Progress
  /** Records what is in the editor. Called as the learner types, so it must stay cheap. */
  saveSource: (key: string, source: string) => void
  markPassed: (key: string) => void
  /** Forgets one exercise, so Reset really does start it over. */
  forgetTask: (key: string) => void
  visitLesson: (slug: string) => void
  resetAll: () => void
}

const ProgressContext = createContext<ProgressApi | null>(null)

/** Long enough to coalesce typing, short enough that nothing is lost to a crash. */
const WRITE_DELAY_MS = 400

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(readProgress)

  const pending = useRef<Progress | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flush = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current)
      timer.current = null
    }
    if (pending.current !== null) {
      writeProgress(pending.current)
      pending.current = null
    }
  }, [])

  const schedule = useCallback(
    (next: Progress) => {
      pending.current = next
      if (timer.current === null) {
        timer.current = setTimeout(() => {
          timer.current = null
          flush()
        }, WRITE_DELAY_MS)
      }
    },
    [flush],
  )

  useEffect(() => {
    // `pagehide` rather than `beforeunload`: Safari on iOS does not reliably fire
    // `beforeunload`, and `visibilitychange` covers switching apps, which on a phone is the
    // usual way a page stops being looked at.
    const onHide = () => flush()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }

    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVisibility)
      // Unmounting is not a reason to drop what has not been written yet.
      flush()
    }
  }, [flush])

  const update = useCallback(
    (change: (current: Progress) => Progress, immediate: boolean) => {
      setProgress((current) => {
        const next = change(current)
        if (next === current) return current
        if (immediate) {
          pending.current = next
          flush()
        } else {
          schedule(next)
        }
        return next
      })
    },
    [flush, schedule],
  )

  const api = useMemo<ProgressApi>(
    () => ({
      progress,
      // Typed text is debounced; the rest are single deliberate acts, rare enough to write
      // at once so that they survive a crash in the next half-second.
      saveSource: (key, source) => update((current) => withTaskSource(current, key, source), false),
      markPassed: (key) => update((current) => withTaskPassed(current, key, true), true),
      forgetTask: (key) => update((current) => withTaskCleared(current, key), true),
      visitLesson: (slug) => update((current) => withLastLesson(current, slug), true),
      resetAll: () => {
        if (timer.current !== null) {
          clearTimeout(timer.current)
          timer.current = null
        }
        pending.current = null
        clearProgress()
        setProgress(EMPTY_PROGRESS)
      },
    }),
    [progress, update],
  )

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>
}

export function useProgress(): ProgressApi {
  const api = useContext(ProgressContext)
  if (api === null) {
    // A silent fallback would mean progress quietly not being saved, which is worse than a
    // crash in development: nobody notices until they have lost something.
    throw new Error('useProgress was called outside a ProgressProvider')
  }
  return api
}
