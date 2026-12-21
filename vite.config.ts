import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import legacy from '@vitejs/plugin-legacy'
import autoprefixer from 'autoprefixer'
import browserslist from 'browserslist'
import { securityHeaders } from './build/securityHeaders.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    legacy({
      targets: browserslist.loadConfig({ path: fileURLToPath(new URL('.', import.meta.url)) }) ?? undefined,
    }),
    securityHeaders(),
  ],
  css: {
    postcss: {
      plugins: [autoprefixer()],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
