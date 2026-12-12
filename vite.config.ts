import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * GitHub Pages has no server-side rewrite, so a deep link such as
 * `/the-source/lesson/generics` is a request for a file that does not exist. Pages serves
 * `404.html` for those, so shipping a copy of the app there lets the router take over and
 * the link work. Without this, every lesson URL is reachable only by clicking from the
 * home page, and a reload breaks it.
 */
function pagesFallback(): Plugin {
  return {
    name: 'pages-404-fallback',
    apply: 'build',
    closeBundle() {
      const dist = resolve(import.meta.dirname, 'dist')
      copyFileSync(resolve(dist, 'index.html'), resolve(dist, '404.html'))
    },
  }
}

// GitHub Pages serves this project from a subdirectory, so built asset URLs need that
// prefix; the dev server serves from the root. `import.meta.env.BASE_URL` reflects this.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/the-source/' : '/',
  plugins: [react(), pagesFallback()],
}))
