import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { lessonBySlug, lessonNeighbours } from '../lessons/catalog'
import CodeBlock from '../components/CodeBlock'
import Playground from '../components/Playground'

export default function LessonPage() {
  const { t } = useTranslation()
  const { slug = '' } = useParams()
  const lesson = lessonBySlug(slug)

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
  let exerciseNumber = 0

  return (
    <article className="lesson">
      <header>
        <h1>{t(prefix + 'title')}</h1>
        <p className="lede">{t(prefix + 'summary')}</p>
        <p className="muted">{t('lesson.minutes', { count: lesson.minutes })}</p>
      </header>

      {lesson.blocks.map((block, index) => {
        switch (block.kind) {
          case 'heading':
            return <h2 key={index}>{t(prefix + block.text)}</h2>

          case 'prose':
            return <p key={index}>{t(prefix + block.text)}</p>

          case 'example':
            return (
              <figure key={index}>
                <CodeBlock code={block.code} expectError={block.expectError} />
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
                <Playground task={block} lessonSlug={lesson.slug} />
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
