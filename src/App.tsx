import { useEffect } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { applyLanguage, isLanguage, type Language } from './i18n'
import { CheckerProvider } from './shared/CheckerContext'
import { ProgressProvider } from './shared/ProgressContext'
import Home from './pages/Home'
import LessonPage from './pages/LessonPage'

export default function App() {
  const { t, i18n } = useTranslation()
  const language: Language = isLanguage(i18n.language) ? i18n.language : 'he'

  // Keeps `lang` and `dir` on <html> in step with the chosen language, so the page
  // direction, text selection and punctuation all behave.
  useEffect(() => {
    applyLanguage(language)
  }, [language])

  return (
    <CheckerProvider>
      <ProgressProvider>
        <header className="site-header">
          <Link className="brand" to="/">
            <strong>{t('app.title')}</strong>
            <span className="muted">{t('app.tagline')}</span>
          </Link>
          <button
            type="button"
            className="button"
            onClick={() => void i18n.changeLanguage(language === 'he' ? 'en' : 'he')}
          >
            {t('app.switchLanguage')}
          </button>
        </header>

        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lesson/:slug" element={<LessonPage />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
      </ProgressProvider>
    </CheckerProvider>
  )
}
