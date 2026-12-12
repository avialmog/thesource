import { describe, expect, it } from 'vitest'
import { reasonKeys, requirementDetail, requirementLabel, type Translate } from './requirementText'
import type { Expectation } from '../engine/lessonCheck'
import { LESSONS } from '../lessons/catalog'
import { lessonTasks } from '../lessons/types'
import he from '../locales/he.json'
import en from '../locales/en.json'

/** Echoes the key and its arguments, so a test can see exactly what was asked for. */
const echo: Translate = (key, options) =>
  options ? `${key}(${Object.entries(options).map(([k, v]) => `${k}=${String(v)}`).join(',')})` : key

function lookup(tree: unknown, path: string): string | undefined {
  let node: unknown = tree
  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' ? node : undefined
}

describe('requirementLabel', () => {
  it('states each kind of requirement', () => {
    expect(requirementLabel({ kind: 'compiles' }, echo)).toBe('playground.requirement.compiles')
    expect(requirementLabel({ kind: 'errors', code: 2339 }, echo)).toBe('playground.requirement.errors(code=2339)')
    expect(requirementLabel({ kind: 'logs', values: ['a', 'b'] }, echo)).toBe('playground.requirement.logs(values=a / b)')
  })

  it('names both the expression and the exact type for a type requirement', () => {
    const expectation: Expectation = { kind: 'typeOf', expression: 'x', equals: 'string' }
    expect(requirementLabel(expectation, echo)).toBe('playground.requirement.typeOf(expression=x,type=string)')
  })

  it('explains a forbidden pattern by its reason, never by its regex', () => {
    // A learner should not be shown `\bas\s+any\b`.
    const label = requirementLabel({ kind: 'forbids', pattern: '\\bany\\b', reason: 'any' }, echo)
    expect(label).toBe('playground.requirement.forbids — playground.reason.any')
    expect(label).not.toContain('\\b')
  })
})

describe('requirementDetail', () => {
  const detailFor = (expectation: Expectation, detail: string) =>
    requirementDetail({ expectation, passed: false, detail }, echo)

  it('says nothing when the requirement passed', () => {
    expect(requirementDetail({ expectation: { kind: 'compiles' }, passed: true, detail: '' }, echo)).toBeNull()
  })

  it('reports what was actually logged', () => {
    expect(detailFor({ kind: 'logs', values: ['42'] }, '41')).toBe('playground.requirement.logsFail(detail=41)')
  })

  it('sends the learner to the compile errors first, rather than blaming the output', () => {
    expect(detailFor({ kind: 'logs', values: ['42'] }, 'errors')).toBe('playground.requirement.logsBlocked')
    expect(detailFor({ kind: 'typeOf', expression: 'x', equals: 'string' }, 'errors')).toBe(
      'playground.requirement.typeOfBlocked',
    )
  })

  it('adds nothing to a forbidden-pattern failure, whose label already says it', () => {
    expect(detailFor({ kind: 'forbids', pattern: 'x', reason: 'any' }, 'any')).toBeNull()
    expect(detailFor({ kind: 'requires', pattern: 'x', reason: 'never' }, 'never')).toBeNull()
  })
})

describe('reasons used by the course', () => {
  it('has a translation for every reason the lessons refer to, in both languages', () => {
    // These keys are built at runtime from the lesson data, so no static check would catch
    // a reason with no text behind it. It would reach a learner as a raw key.
    const used = reasonKeys(LESSONS.flatMap((lesson) => lessonTasks(lesson).flatMap((task) => task.expectations)))
    expect(used.length).toBeGreaterThan(0)

    for (const key of used) {
      expect(lookup(he, key), `he is missing ${key}`).toBeTypeOf('string')
      expect(lookup(en, key), `en is missing ${key}`).toBeTypeOf('string')
    }
  })
})
