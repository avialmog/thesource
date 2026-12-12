import { describe, expect, it } from 'vitest'
import he from './he.json'
import en from './en.json'
import { LESSONS } from '../lessons/catalog'
import { lessonTextKeys } from '../lessons/types'

/**
 * Keeping the two languages and the lessons in step.
 *
 * A bilingual course decays in a specific way: a lesson gains a paragraph, one locale gets
 * it, and the other shows a raw key like `lessons.generics.p7` to its readers. Nobody
 * notices, because nobody reads the course in both languages. These tests do.
 */

type Tree = { [key: string]: string | Tree }

function flatten(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? [path] : flatten(value, path)
  })
}

function lookup(tree: Tree, path: string): string | undefined {
  let node: string | Tree | undefined = tree
  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined
    node = node[part]
  }
  return typeof node === 'string' ? node : undefined
}

const hebrew = he as Tree
const english = en as Tree

describe('locales', () => {
  it('has exactly the same keys in both languages', () => {
    const inHebrew = flatten(hebrew).sort()
    const inEnglish = flatten(english).sort()

    expect(inEnglish.filter((k) => !inHebrew.includes(k))).toEqual([])
    expect(inHebrew.filter((k) => !inEnglish.includes(k))).toEqual([])
  })

  it('has no empty strings', () => {
    for (const tree of [hebrew, english]) {
      for (const key of flatten(tree)) {
        expect(lookup(tree, key)!.trim(), key).not.toBe('')
      }
    }
  })

  it('provides every key the lessons ask for, in both languages', () => {
    for (const lesson of LESSONS) {
      for (const key of lessonTextKeys(lesson)) {
        expect(lookup(hebrew, key), `he is missing ${key}`).toBeTypeOf('string')
        expect(lookup(english, key), `en is missing ${key}`).toBeTypeOf('string')
      }
    }
  })

  it('has no lesson text that no lesson refers to', () => {
    // The other direction: prose left behind after a block was removed is dead weight, and
    // it hides the fact that the lesson no longer shows it.
    const asked = new Set(LESSONS.flatMap(lessonTextKeys))
    const present = flatten(hebrew).filter((key) => key.startsWith('lessons.'))
    expect(present.filter((key) => !asked.has(key))).toEqual([])
  })

  it('translates the interpolation placeholders identically', () => {
    // `{{count}}` missing from one language is a sentence with a hole in it.
    const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort()

    for (const key of flatten(hebrew)) {
      expect(placeholders(lookup(english, key)!), key).toEqual(placeholders(lookup(hebrew, key)!))
    }
  })

  it('names every lesson in both languages', () => {
    for (const lesson of LESSONS) {
      expect(lookup(hebrew, `lessons.${lesson.slug}.title`), lesson.slug).toBeTruthy()
      expect(lookup(english, `lessons.${lesson.slug}.title`), lesson.slug).toBeTruthy()
    }
  })
})
