import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-oxc'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_URL || 'http://localhost:8000'

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/debate': { target: apiTarget, changeOrigin: true },
        '/debate-of-day': { target: apiTarget, changeOrigin: true },
        '/trending': { target: apiTarget, changeOrigin: true },
        '/stats': { target: apiTarget, changeOrigin: true },
        '/user': { target: apiTarget, changeOrigin: true },
        '/leaderboard': { target: apiTarget, changeOrigin: true },
        '/debate-of-day': { target: apiTarget, changeOrigin: true },
        '/health': { target: apiTarget, changeOrigin: true },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  }
})
