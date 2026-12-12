import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LESSONS, lessonBySlug } from '../lessons/catalog'
import { lessonTasks, lessonTextKeys } from '../lessons/types'
import { useProgress } from '../shared/ProgressContext'
import { courseProgress, lessonProgress } from '../shared/progress'

/**
 * The course index, with search.
 *
 * Search covers the lesson's whole translated text, not just its title. The reason someone
 * types "narrowing" is that they met the word somewhere and want the explanation — and the
 * explanation is in a paragraph, not in a heading.
 */
export default function Home() {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const { progress, resetAll } = useProgress()
  const [confirmingReset, setConfirmingReset] = useState(false)

  // Rebuilt when the language changes, because it indexes the translated prose.
  const index = useMemo(
    () =>
      LESSONS.map((lesson) => ({
        lesson,
        haystack: [lesson.slug, ...lessonTextKeys(lesson).map((key) => t(key))].join(' ').toLowerCase(),
      })),
    [t, i18n.language],
  )

  const taskCounts = useMemo(
    () => LESSONS.map((lesson) => ({ slug: lesson.slug, taskCount: lessonTasks(lesson).length })),
    [],
  )
  const course = courseProgress(progress, taskCounts)

  // Only offered when it leads somewhere: a lesson that has since been renamed or removed is
  // not somewhere to carry on from.
  const carryOn = progress.lastLesson === null ? undefined : lessonBySlug(progress.lastLesson)

  const trimmed = query.trim().toLowerCase()
  const matches = trimmed === '' ? LESSONS : index.filter((entry) => entry.haystack.includes(trimmed)).map((e) => e.lesson)

  return (
    <div className="home">
      <p className="lede">{t('home.intro')}</p>
      <p className="muted">{t('home.assumes')}</p>

      {carryOn && (
        <p className="carry-on">
          <Link className="button primary" to={`/lesson/${carryOn.slug}`}>
            {t('home.carryOn', { title: t(`lessons.${carryOn.slug}.title`) })}
          </Link>
        </p>
      )}

      {course.done > 0 && (
        <p className="muted progress-summary">
          {t('home.courseProgress', { done: course.done, total: course.total })}
          {confirmingReset ? (
            <>
              {' '}
              <button
                type="button"
                className="link-button danger"
                onClick={() => {
                  resetAll()
                  setConfirmingReset(false)
                }}
              >
                {t('home.resetConfirm')}
              </button>{' '}
              <button type="button" className="link-button" onClick={() => setConfirmingReset(false)}>
                {t('home.resetCancel')}
              </button>
            </>
          ) : (
            <>
              {' '}
              {/* Asks twice, because this throws away work and cannot be undone. */}
              <button type="button" className="link-button" onClick={() => setConfirmingReset(true)}>
                {t('home.reset')}
              </button>
            </>
          )}
        </p>
      )}

      <label className="search">
        <span className="visually-hidden">{t('home.searchLabel')}</span>
        <input
          type="search"
          value={query}
          placeholder={t('home.searchPlaceholder')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      <p className="muted count">{t('home.resultCount', { count: matches.length })}</p>

      {matches.length === 0 && <p className="note">{t('home.noResults', { query: query.trim() })}</p>}

      <ol className="lesson-list">
        {matches.map((lesson) => {
          // The number shown is the lesson's place in the course, not in the filtered list.
          const number = LESSONS.indexOf(lesson) + 1
          const tasks = lessonTasks(lesson)
          const done = lessonProgress(progress, lesson.slug, tasks.length)
          return (
            <li key={lesson.slug}>
              <Link className={`lesson-card${done.done ? ' done' : ''}`} to={`/lesson/${lesson.slug}`}>
                <span className="lesson-number">
                  {t('home.lessonNumber', { number })}
                  {done.done ? (
                    <span className="lesson-done">{t('home.lessonDone')}</span>
                  ) : (
                    done.passed > 0 && (
                      <span className="lesson-partial">
                        {t('home.lessonPartial', { passed: done.passed, total: done.total })}
                      </span>
                    )
                  )}
                </span>
                <h2>{t(`lessons.${lesson.slug}.title`)}</h2>
                <p>{t(`lessons.${lesson.slug}.summary`)}</p>
                <span className="muted meta">
                  {t('home.minutes', { count: lesson.minutes })} · {t('home.tasks', { count: tasks.length })}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
