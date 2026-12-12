import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { environmentByName } from '../engine/environments'
import { checkTask, type TaskResult } from '../engine/lessonCheck'
import type { Block } from '../lessons/types'
import { useChecker } from '../shared/CheckerContext'
import { useProgress } from '../shared/ProgressContext'
import { savedSource } from '../shared/progress'
import Editor from './Editor'
import { requirementDetail, requirementLabel, type Translate } from './requirementText'

type Task = Extract<Block, { kind: 'task' }>

/**
 * One exercise: an editor, the compiler's verdict, and the list of requirements.
 *
 * The requirements are visible from the start, before any attempt. An exercise that only
 * says whether you passed is a guessing game; one that states what has to be true is a
 * specification, and reading it is part of the work.
 */
export default function Playground({
  task,
  lessonSlug,
  environmentName,
  progressKey,
}: {
  task: Task
  lessonSlug: string
  /** The lesson's declared world, if it has one. See `engine/environments.ts`. */
  environmentName?: string
  /** Identifies this exercise in the saved progress. */
  progressKey: string
}) {
  const { t } = useTranslation()
  const state = useChecker()
  const environment = environmentByName(environmentName)
  const { progress, saveSource, markPassed, forgetTask } = useProgress()

  // The learner's own work wins over the starter, and is read once at mount rather than in
  // an effect, so the starter is never shown first and then replaced — which looks exactly
  // like losing what you wrote.
  const [source, setSource] = useState(() => savedSource(progress, progressKey) ?? task.starter)
  const solvedEarlier = progress.tasks[progressKey]?.passed === true
  const [result, setResult] = useState<TaskResult | null>(null)
  const [output, setOutput] = useState<{ logs: string[]; error: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [showHint, setShowHint] = useState(false)

  const ready = state.status === 'ready'
  const prefix = `lessons.${lessonSlug}.`

  // i18next's `t` is a stack of overloads for features this app does not use — default
  // values, template-string keys, arrays of keys — and so it is not assignable to the
  // narrow signature the requirement helpers want, even though calling it is fine. The
  // boundary with the library is adapted here, once, instead of widening those helpers to
  // `any` in a project whose own exercises forbid it.
  const translate: Translate = (key, options) => t(key, options ?? {})

  // Re-tokenized only when the text or the compiler changes, not on every render — the
  // requirement list and the diagnostics below re-render for their own reasons.
  const tokenize = state.status === 'ready' ? state.tokenize : null
  const tokens = useMemo(() => (tokenize ? tokenize(source) : null), [tokenize, source])

  async function handleCheck() {
    if (!ready) return
    setBusy(true)
    try {
      const marked = await checkTask(state.checker, task.expectations, source, environment)
      setResult(marked)
      setOutput(null)
      if (marked.passed) markPassed(progressKey)
    } finally {
      setBusy(false)
    }
  }

  async function handleRun() {
    if (!ready) return
    setBusy(true)
    try {
      setOutput(await state.checker.run(source, environment))
      setResult(null)
    } finally {
      setBusy(false)
    }
  }

  function handleReset() {
    setSource(task.starter)
    setResult(null)
    setOutput(null)
    setShowSolution(false)
    // Reset has to forget the saved copy too, or the next visit restores the very code the
    // learner just asked to be rid of.
    forgetTask(progressKey)
  }

  const errors = result?.diagnostics.filter((d) => d.category === 'error') ?? []

  return (
    <section className="playground">
      <p className="playground-prompt">{t(prefix + task.prompt)}</p>

      {/*
        Says the exercise was solved before, and says nothing about the code in the editor
        now. The requirement list below stays unmarked until the learner presses Check: a tick
        beside code that has not been checked in this session would be a guess dressed as a
        verdict, and the whole course rests on not doing that.
      */}
      {solvedEarlier && !result && <p className="note solved">{t('playground.solvedEarlier')}</p>}

      <Editor
        value={source}
        tokens={tokens}
        label={t('playground.editorLabel')}
        onChange={(next) => {
          setSource(next)
          saveSource(progressKey, next)
          // Both are cleared because they describe the previous text. Leaving a green tick
          // next to code that has since been edited is the one lie this screen must not tell.
          setResult(null)
          setOutput(null)
        }}
      />

      <div className="toolbar">
        <button type="button" className="button primary" onClick={handleCheck} disabled={!ready || busy}>
          {busy ? t('playground.checking') : t('playground.check')}
        </button>
        <button type="button" className="button" onClick={handleRun} disabled={!ready || busy}>
          {t('playground.run')}
        </button>
        <button type="button" className="button" onClick={handleReset}>
          {t('playground.reset')}
        </button>
        {task.hint && (
          <button type="button" className="button" onClick={() => setShowHint((v) => !v)}>
            {t('playground.hint')}
          </button>
        )}
        <button type="button" className="button" onClick={() => setShowSolution((v) => !v)}>
          {showSolution ? t('playground.hideSolution') : t('playground.showSolution')}
        </button>
      </div>

      {state.status === 'loading' && (
        <p className="note">
          {t('playground.loading')} <span className="muted">{t('playground.loadingNote')}</span>
        </p>
      )}
      {state.status === 'failed' && <p className="note fail">{t('playground.loadFailed', { message: state.message })}</p>}

      {showHint && task.hint && <p className="note hint">{t(prefix + task.hint)}</p>}

      <ul className="requirements">
        {task.expectations.map((expectation, index) => {
          const outcome = result?.results[index]
          const mark = outcome === undefined ? '•' : outcome.passed ? '✓' : '✗'
          const status = outcome === undefined ? 'pending' : outcome.passed ? 'pass' : 'fail'
          const detail = outcome ? requirementDetail(outcome, translate) : null

          return (
            <li key={index} className={`requirement ${status}`}>
              <span className="mark" aria-hidden="true">
                {mark}
              </span>
              <span>
                {requirementLabel(expectation, translate)}
                {detail && <span className="requirement-detail"> — {detail}</span>}
              </span>
            </li>
          )
        })}
      </ul>

      {result?.passed && <p className="note pass">{t('playground.allPassed')}</p>}

      {result && errors.length > 0 && (
        <div className="diagnostics" dir="ltr">
          {errors.map((d, i) => (
            <p key={i} className="diagnostic">
              <span className="errcode">TS{d.code}</span>
              <span className="errpos">{t('playground.position', { line: d.line, column: d.column })}</span>
              <span className="errmsg">{d.message}</span>
            </p>
          ))}
        </div>
      )}

      {output && (
        <div className="output">
          <h4>{t('playground.output')}</h4>
          {output.logs.length === 0 && !output.error && <p className="muted">{t('playground.noOutput')}</p>}
          {output.logs.length > 0 && (
            <pre className="code" dir="ltr">
              <code>{output.logs.join('\n')}</code>
            </pre>
          )}
          {output.error && <p className="note fail">{t('playground.threw', { message: output.error })}</p>}
        </div>
      )}

      {showSolution && (
        <div className="solution">
          <pre className="code" dir="ltr">
            <code>{task.solution}</code>
          </pre>
          <p className="muted">{t('playground.solutionNote')}</p>
        </div>
      )}
    </section>
  )
}
