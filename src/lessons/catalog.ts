import type { Lesson } from './types'
import { inference, whyTypes } from './foundations'
import { strictNull, unionsAndNarrowing } from './unions'
import { arraysAndTuples, objectShapes } from './shapes'
import { functions, generics } from './abstraction'
import { discriminatedUnions, unknownAndGuards } from './modelling'
import { animation, runningProcesses, takingInput, workingWithFiles } from './outside'

/**
 * The course, in order.
 *
 * The order is an argument, not a list of topics. It assumes a working JavaScript
 * programmer, so it skips loops and functions entirely and starts at the first thing
 * TypeScript actually adds. Unions and narrowing come early because they are the idea the
 * rest of the language is built on, and because they are what a JavaScript programmer
 * already does in their head — `typeof x === "string"` is not a new habit, it is an
 * existing one the compiler has learned to read.
 *
 * Generics come late on purpose. They are usually taught early, as syntax, which produces
 * people who can read `Array<T>` and cannot write one. After unions, constraints have
 * something to constrain.
 *
 * The last four are a different kind of lesson: not a feature of the language, but what to
 * do when the code has to talk to something the compiler cannot see. They come last because
 * every one of them is an application of what came before — a callback type, a `| null`, a
 * caught `unknown`, a discriminated union — and they land as recognition rather than as new
 * material. Putting them first, which is where a tutorial organised by task would put them,
 * would mean teaching the same ideas twice and badly.
 */
export const LESSONS: Lesson[] = [
  whyTypes,
  inference,
  unionsAndNarrowing,
  strictNull,
  objectShapes,
  arraysAndTuples,
  functions,
  generics,
  discriminatedUnions,
  unknownAndGuards,
  animation,
  takingInput,
  workingWithFiles,
  runningProcesses,
]

export function lessonBySlug(slug: string): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.slug === slug)
}

export function lessonNeighbours(slug: string): { previous: Lesson | null; next: Lesson | null } {
  const index = LESSONS.findIndex((lesson) => lesson.slug === slug)
  if (index === -1) return { previous: null, next: null }
  return {
    previous: index > 0 ? LESSONS[index - 1] : null,
    next: index < LESSONS.length - 1 ? LESSONS[index + 1] : null,
  }
}
