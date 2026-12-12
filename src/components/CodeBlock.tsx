import { useTranslation } from 'react-i18next'
import { useChecker } from '../shared/CheckerContext'

/**
 * A read-only example.
 *
 * When the example is meant to be rejected, the error shown underneath is not stored text —
 * it is fetched from the compiler once it has loaded. So the message a reader sees is
 * word-for-word the one their own editor would give them, including when a TypeScript
 * upgrade changes the wording.
 */
export default function CodeBlock({ code, expectError }: { code: string; expectError?: number }) {
  const { t } = useTranslation()
  const state = useChecker()

  const diagnostic =
    expectError !== undefined && state.status === 'ready'
      ? state.checker.check(code).find((d) => d.code === expectError)
      : undefined

  return (
    <div className="codeblock">
      {/* Code reads left to right whatever the prose around it does. */}
      <pre className="code" dir="ltr">
        <code>{code}</code>
      </pre>

      {expectError !== undefined && (
        <p className="codeblock-error" dir="ltr">
          <span className="errcode">TS{expectError}</span>
          {diagnostic ? (
            <>
              <span className="errpos">
                {t('playground.position', { line: diagnostic.line, column: diagnostic.column })}
              </span>
              <span className="errmsg">{diagnostic.message}</span>
            </>
          ) : (
            <span className="errmsg errmsg-pending">…</span>
          )}
        </p>
      )}
    </div>
  )
}
