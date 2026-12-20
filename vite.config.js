import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const sipDomain = env.VITE_SIP_DOMAIN || '192.168.1.252';

  return {
    plugins: [tailwindcss(), react(), basicSsl()],
    server: {
      host: true,
      port: 3000,
      watch: {
        ignored: ['**/server/data.json', '**/server/data.json.bak', '**/dist/**', '**/.git/**']
      },
      proxy: {
        '/ws': {
          target: `ws://${sipDomain}:8088`,
          ws: true,
          changeOrigin: true,
          secure: false,
        },
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
          xfwd: true
        }
      }
    }
  };
})
