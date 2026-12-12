import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LESSONS } from '../lessons/catalog'
import { lessonTasks, lessonTextKeys } from '../lessons/types'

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

  // Rebuilt when the language changes, because it indexes the translated prose.
  const index = useMemo(
    () =>
      LESSONS.map((lesson) => ({
        lesson,
        haystack: [lesson.slug, ...lessonTextKeys(lesson).map((key) => t(key))].join(' ').toLowerCase(),
      })),
    [t, i18n.language],
  )

  const trimmed = query.trim().toLowerCase()
  const matches = trimmed === '' ? LESSONS : index.filter((entry) => entry.haystack.includes(trimmed)).map((e) => e.lesson)

  return (
    <div className="home">
      <p className="lede">{t('home.intro')}</p>
      <p className="muted">{t('home.assumes')}</p>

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
          return (
            <li key={lesson.slug}>
              <Link className="lesson-card" to={`/lesson/${lesson.slug}`}>
                <span className="lesson-number">{t('home.lessonNumber', { number })}</span>
                <h2>{t(`lessons.${lesson.slug}.title`)}</h2>
                <p>{t(`lessons.${lesson.slug}.summary`)}</p>
                <span className="muted meta">
                  {t('home.minutes', { count: lesson.minutes })} · {t('home.tasks', { count: lessonTasks(lesson).length })}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
