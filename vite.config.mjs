import { defineConfig, loadEnv } from 'vite'
import { existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { api } from './sources.mjs'
import { stopVision } from './engine/local-vision.mjs'
import { stopDiscussion } from './engine/comment-digest.mjs'
import { stopWriter } from './engine/local-writer.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'MORPER_')
  const configure = (server) => {
    server.middlewares.use('/api', api(env))
    server.httpServer?.once('close', stopWriter)
    server.httpServer?.once('close', stopVision)
    server.httpServer?.once('close', stopDiscussion)
  }
  return {
    build: {
      rollupOptions: {
        input:
          mode === 'hosted' || !existsSync('reddit-request.html')
            ? ['index.html']
            : ['index.html', 'reddit-request.html'],
      },
    },
    plugins: [
      react(),
      { name: 'morper-sources', configureServer: configure, configurePreviewServer: configure },
    ],
  }
})
