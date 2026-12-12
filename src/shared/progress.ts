/**
 * Remembering where the learner got to, and what they wrote.
 *
 * Two different things are kept, and they are not equally important. Which exercises have
 * been solved is a record of progress. The half-finished code in the editor is the learner's
 * own work, and losing it to a closed tab or a phone reclaiming memory is the kind of thing
 * that makes someone stop using a tool. Both are stored; the second is the reason this
 * module exists.
 *
 * Everything is in `localStorage` and nothing leaves the device. There is no account, no
 * sync, and no need for either: the thing being protected is a few kilobytes of text that
 * only matters to one person on one browser.
 *
 * The logic is written as pure functions over a plain value, with the storage read and write
 * at the edges. That is what makes it testable without a DOM, and it is also what keeps the
 * validation in one place — a browser's `localStorage` is shared with every earlier version
 * of this app and with anything else on the origin, so what comes out of it is untrusted
 * input, not a `Progress`.
 */

export const STORAGE_KEY = 'the-source:progress'

/** Bumped only for a change old data cannot be read as. Unknown versions are discarded. */
export const PROGRESS_VERSION = 1

export interface TaskProgress {
  /** What the learner last had in the editor. */
  source: string
  /** Whether every requirement passed at least once. */
  passed: boolean
}

export interface Progress {
  version: number
  /** The last lesson opened, for the "carry on" link. */
  lastLesson: string | null
  /** Keyed by `taskKey`. */
  tasks: Record<string, TaskProgress>
}

export const EMPTY_PROGRESS: Progress = { version: PROGRESS_VERSION, lastLesson: null, tasks: {} }

/**
 * Identifies one exercise.
 *
 * The lesson slug and the exercise's position within it. A slug is stable by the rule stated
 * in `lessons/types.ts`, so this key survives reordering the course — which reordering the
 * array would not, and which is why the index alone is not the key.
 */
export function taskKey(slug: string, index: number): string {
  return `${slug}#${index}`
}

/**
 * Reads whatever is in storage and returns something usable, always.
 *
 * Never throws and never returns a partly-valid object. Anything unexpected — storage
 * disabled, invalid JSON, a shape from a future version, a single malformed entry — resolves
 * to a clean record rather than to a crash on a page the learner only wanted to read. Losing
 * saved progress is a disappointment; a blank page is a broken app.
 */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return EMPTY_PROGRESS

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return EMPTY_PROGRESS
  }

  if (typeof parsed !== 'object' || parsed === null) return EMPTY_PROGRESS
  const candidate = parsed as Record<string, unknown>

  // A newer version of the app may have written a shape this one cannot read. Discarding is
  // the honest response: guessing at it would produce confident nonsense.
  if (candidate.version !== PROGRESS_VERSION) return EMPTY_PROGRESS

  const tasks: Record<string, TaskProgress> = {}
  const storedTasks = candidate.tasks
  if (typeof storedTasks === 'object' && storedTasks !== null) {
    for (const [key, value] of Object.entries(storedTasks as Record<string, unknown>)) {
      if (typeof value !== 'object' || value === null) continue
      const entry = value as Record<string, unknown>
      // One bad entry drops itself and leaves the rest alone, rather than discarding
      // everything the learner has done.
      if (typeof entry.source !== 'string') continue
      tasks[key] = { source: entry.source, passed: entry.passed === true }
    }
  }

  return {
    version: PROGRESS_VERSION,
    lastLesson: typeof candidate.lastLesson === 'string' ? candidate.lastLesson : null,
    tasks,
  }
}

export function readProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(STORAGE_KEY))
  } catch {
    // Private browsing and blocked storage both throw on access, not on write.
    return EMPTY_PROGRESS
  }
}

/** Writes, and says whether it worked. Storage can be full or refused, and that is survivable. */
export function writeProgress(progress: Progress): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to do: there is no state worth reporting a failure to erase nothing.
  }
}

/** The learner's saved code for an exercise, or `null` if they have not started it. */
export function savedSource(progress: Progress, key: string): string | null {
  return progress.tasks[key]?.source ?? null
}

export function isPassed(progress: Progress, key: string): boolean {
  return progress.tasks[key]?.passed === true
}

export function withTaskSource(progress: Progress, key: string, source: string): Progress {
  const existing = progress.tasks[key]
  if (existing?.source === source) return progress

  return {
    ...progress,
    // `passed` is deliberately kept rather than cleared. It records that this exercise was
    // solved once, which editing afterwards does not undo — and a learner who solves an
    // exercise and then experiments in the editor has not become less finished.
    tasks: { ...progress.tasks, [key]: { source, passed: existing?.passed ?? false } },
  }
}

export function withTaskPassed(progress: Progress, key: string, passed: boolean): Progress {
  const existing = progress.tasks[key]
  // Only ever set, never unset: see above.
  if (!passed || existing?.passed === true) return progress

  return {
    ...progress,
    tasks: { ...progress.tasks, [key]: { source: existing?.source ?? '', passed: true } },
  }
}

/** Forgets one exercise entirely, for the Reset button. */
export function withTaskCleared(progress: Progress, key: string): Progress {
  if (!(key in progress.tasks)) return progress

  const tasks = { ...progress.tasks }
  delete tasks[key]
  return { ...progress, tasks }
}

export function withLastLesson(progress: Progress, slug: string): Progress {
  return progress.lastLesson === slug ? progress : { ...progress, lastLesson: slug }
}

/** How much of one lesson is done, for the list. */
export function lessonProgress(
  progress: Progress,
  slug: string,
  taskCount: number,
): { passed: number; total: number; done: boolean } {
  let passed = 0
  for (let index = 0; index < taskCount; index++) {
    if (isPassed(progress, taskKey(slug, index))) passed += 1
  }

  // A lesson with no exercises cannot be finished by solving them, so it is never "done"
  // rather than vacuously done. Every lesson has at least one, enforced by the catalog test.
  return { passed, total: taskCount, done: taskCount > 0 && passed === taskCount }
}

/** How many of the given lessons are finished, for the heading. */
export function courseProgress(
  progress: Progress,
  lessons: { slug: string; taskCount: number }[],
): { done: number; total: number } {
  const done = lessons.filter((lesson) => lessonProgress(progress, lesson.slug, lesson.taskCount).done).length
  return { done, total: lessons.length }
}
