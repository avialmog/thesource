import type { Expectation, ExpectationResult } from '../engine/lessonCheck'

/** The subset of i18next's `t` this module needs. */
export type Translate = (key: string, options?: Record<string, unknown>) => string

/**
 * Turning a machine-checkable expectation into a sentence a learner can act on.
 *
 * Kept apart from the React component so the wording can be tested, and so the mapping from
 * an expectation to a locale key is in one readable place rather than spread through JSX.
 */

export function requirementLabel(expectation: Expectation, t: Translate): string {
  switch (expectation.kind) {
    case 'compiles':
      return t('playground.requirement.compiles')
    case 'errors':
      return t('playground.requirement.errors', { code: expectation.code })
    case 'logs':
      return t('playground.requirement.logs', { values: expectation.values.join(' / ') })
    case 'typeOf':
      return t('playground.requirement.typeOf', { expression: expectation.expression, type: expectation.equals })
    case 'forbids':
      return `${t('playground.requirement.forbids')} — ${t(`playground.reason.${expectation.reason}`)}`
    case 'requires':
      return `${t('playground.requirement.requires')} — ${t(`playground.reason.${expectation.reason}`)}`
  }
}

/**
 * The extra line shown when a requirement is not met, or null when the label says enough.
 *
 * "Fix the compile errors first" is its own message rather than a failed output comparison,
 * because telling someone their output is wrong when their code does not compile sends them
 * looking in the wrong place.
 */
export function requirementDetail(result: ExpectationResult, t: Translate): string | null {
  if (result.passed) return null
  const { expectation, detail } = result

  switch (expectation.kind) {
    case 'compiles':
      return t('playground.requirement.compilesFail', { detail })
    case 'errors':
      return t('playground.requirement.errorsFail', { code: expectation.code })
    case 'logs':
      return detail === 'errors'
        ? t('playground.requirement.logsBlocked')
        : t('playground.requirement.logsFail', { detail })
    case 'typeOf':
      return detail === 'errors'
        ? t('playground.requirement.typeOfBlocked')
        : t('playground.requirement.typeOfFail', { type: expectation.equals })
    case 'forbids':
    case 'requires':
      return null
  }
}

/** Every `playground.reason.*` key the given expectations refer to. */
export function reasonKeys(expectations: Expectation[]): string[] {
  const reasons = expectations
    .filter((e): e is Extract<Expectation, { kind: 'forbids' | 'requires' }> => e.kind === 'forbids' || e.kind === 'requires')
    .map((e) => `playground.reason.${e.reason}`)
  return [...new Set(reasons)]
}
