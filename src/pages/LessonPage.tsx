import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { environmentByName } from '../engine/environments'
import { useProgress } from '../shared/ProgressContext'
import { taskKey } from '../shared/progress'
import { lessonBySlug, lessonNeighbours } from '../lessons/catalog'
import CodeBlock from '../components/CodeBlock'
import Playground from '../components/Playground'

export default function LessonPage() {
  const { t } = useTranslation()
  const { slug = '' } = useParams()
  const lesson = lessonBySlug(slug)
  const { visitLesson } = useProgress()

  // Recorded in an effect rather than during render, because it writes to storage and to
  // state outside this component. A slug that is not a lesson is not somewhere to carry on
  // from, so it is not remembered.
  const known = lesson !== undefined
  useEffect(() => {
    if (known) visitLesson(slug)
  }, [known, slug, visitLesson])

  if (!lesson) {
    return (
      <div className="lesson">
        <p className="note fail">404</p>
        <Link className="button" to="/">
          {t('app.home')}
        </Link>
      </div>
    )
  }

  const { previous, next } = lessonNeighbours(lesson.slug)
  const prefix = `lessons.${lesson.slug}.`
  const environment = environmentByName(lesson.environment)
  let exerciseNumber = 0

  return (
    <article className="lesson">
      <header>
        <h1>{t(prefix + 'title')}</h1>
        <p className="lede">{t(prefix + 'summary')}</p>
        <p className="muted">{t('lesson.minutes', { count: lesson.minutes })}</p>
      </header>

      {/*
        A lesson with an environment has to show it. Its exercises call functions that exist
        nowhere else, and a learner who cannot see the declarations is guessing at an API
        rather than reading one — which is the opposite of the point. Closed by default,
        because it is reference material and the lesson explains what matters in prose.
      */}
      {environment && (
        <details className="environment">
          <summary>{t('lesson.environment')}</summary>
          <p className="muted">{t('lesson.environmentNote')}</p>
          <CodeBlock code={environment.declarations.trim()} />
        </details>
      )}

      {lesson.blocks.map((block, index) => {
        switch (block.kind) {
          case 'heading':
            return <h2 key={index}>{t(prefix + block.text)}</h2>

          case 'prose':
            return <p key={index}>{t(prefix + block.text)}</p>

          case 'example':
            return (
              <figure key={index}>
                <CodeBlock
                  code={block.code}
                  expectError={block.expectError}
                  environmentName={lesson.environment}
                />
                {block.caption && <figcaption>{t(prefix + block.caption)}</figcaption>}
              </figure>
            )

          case 'task':
            exerciseNumber += 1
            return (
              <div key={index}>
                <h3>
                  {t('lesson.exercise')} {exerciseNumber}
                </h3>
                <Playground
                  task={block}
                  lessonSlug={lesson.slug}
                  environmentName={lesson.environment}
                  progressKey={taskKey(lesson.slug, exerciseNumber - 1)}
                />
              </div>
            )
        }
      })}

      <nav className="lesson-nav">
        {previous ? (
          <Link className="button" to={`/lesson/${previous.slug}`}>
            ← {t('lesson.previous')}: {t(`lessons.${previous.slug}.title`)}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link className="button primary" to={`/lesson/${next.slug}`}>
            {t('lesson.next')}: {t(`lessons.${next.slug}.title`)} →
          </Link>
        )}
      </nav>
    </article>
  )
}
