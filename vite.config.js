import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const fishApiKey =
    env.VITE_FISH_AUDIO_API_KEY || env.FISH_AUDIO_API_KEY || ''

  return {
    plugins: [react()],
    assetsInclude: ["**/*.lottie"],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (id.includes('firebase')) return 'firebase'
            if (id.includes('@mui') || id.includes('@emotion')) return 'mui'
            if (id.includes('gsap')) return 'gsap'
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy: {
        '/api/fish-audio': {
          target: 'https://api.fish.audio',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/fish-audio/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq, req) => {
              if (!fishApiKey) return
              proxyReq.setHeader('Authorization', `Bearer ${fishApiKey}`)
              if (req.url?.includes('/v1/tts')) {
                proxyReq.setHeader('model', 's2-pro')
              }
            })
          },
        },
      },
    },
  }
})
