import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import he from './locales/he.json'
import en from './locales/en.json'

export const LANGUAGES = ['he', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

const STORAGE_KEY = 'the-source:language'

export function isLanguage(value: string): value is Language {
  return (LANGUAGES as readonly string[]).includes(value)
}

/**
 * Hebrew unless the reader has chosen otherwise.
 *
 * Deliberately not browser-detected. The course was written in Hebrew first and the English
 * is the translation, so Hebrew is the better default even for a visitor whose browser is
 * set to something else; and a reader who switches once should not have to switch again on
 * their next visit.
 */
function initialLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && isLanguage(stored)) return stored
  } catch {
    // Private browsing can make localStorage throw on access. Not worth failing over.
  }
  return 'he'
}

export const DIRECTION: Record<Language, 'rtl' | 'ltr'> = { he: 'rtl', en: 'ltr' }

export function applyLanguage(language: Language): void {
  document.documentElement.lang = language
  document.documentElement.dir = DIRECTION[language]
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Remembering the choice is a convenience, not a requirement.
  }
}

void i18next.use(initReactI18next).init({
  resources: { he: { translation: he }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: 'he',
  interpolation: { escapeValue: false },
})

export default i18next
