import type { Expectation } from '../engine/lessonCheck'

/**
 * What a lesson is made of.
 *
 * Prose lives in the locale files and is referenced by key; code lives here, in one copy.
 * Code is not translated — `const` is `const` in every language, and a learner who met
 * `greeting` in Hebrew prose and `ברכה` in the editor would be learning a dialect of
 * TypeScript that does not exist. Only the words around the code change.
 */

export type Block =
  /** A paragraph. `text` is a key under `lessons.<slug>.` in the locale files. */
  | { kind: 'prose'; text: string }
  /** A heading inside a lesson. */
  | { kind: 'heading'; text: string }
  /**
   * Code to read, not to edit. `caption` explains what to look at.
   *
   * `expectError` states that this example is *meant* to be rejected, and by which error.
   * It is verified against the real compiler in the test suite, so an example that claims
   * to fail and does not — or fails differently — breaks the build rather than quietly
   * teaching something untrue.
   */
  | { kind: 'example'; code: string; caption?: string; expectError?: number }
  /** An exercise: the learner edits `starter` until every expectation passes. */
  | { kind: 'task'; prompt: string; starter: string; solution: string; expectations: Expectation[]; hint?: string }

export interface Lesson {
  /** Stable id, used in the URL and as the locale key. Never renumber these. */
  slug: string
  /** Roughly how long the lesson takes, in minutes. Shown so a reader can plan. */
  minutes: number
  /**
   * A key in `engine/environments.ts`, for a lesson whose code talks to something outside
   * the language — frames, input, files, processes.
   *
   * Omitted, and the lesson sees TypeScript and `console`, which is all a lesson about the
   * type system needs. Named, and the environment's declarations are compiled alongside the
   * lesson and its implementations are in scope when the lesson runs.
   */
  environment?: string
  blocks: Block[]
}

export function lessonTasks(lesson: Lesson): Extract<Block, { kind: 'task' }>[] {
  return lesson.blocks.filter((b): b is Extract<Block, { kind: 'task' }> => b.kind === 'task')
}

export function lessonExamples(lesson: Lesson): Extract<Block, { kind: 'example' }>[] {
  return lesson.blocks.filter((b): b is Extract<Block, { kind: 'example' }> => b.kind === 'example')
}

/** Every locale key a lesson refers to, fully qualified. */
export function lessonTextKeys(lesson: Lesson): string[] {
  const keys = [`lessons.${lesson.slug}.title`, `lessons.${lesson.slug}.summary`]

  for (const block of lesson.blocks) {
    if (block.kind === 'prose' || block.kind === 'heading') keys.push(`lessons.${lesson.slug}.${block.text}`)
    if (block.kind === 'example' && block.caption) keys.push(`lessons.${lesson.slug}.${block.caption}`)
    if (block.kind === 'task') {
      keys.push(`lessons.${lesson.slug}.${block.prompt}`)
      if (block.hint) keys.push(`lessons.${lesson.slug}.${block.hint}`)
    }
  }

  return keys
}
