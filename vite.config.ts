import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1', port: 5174, strictPort: true,
    fs: { deny: ['.env', '.env.*', '.dev.vars*', '*.{crt,pem,key,p12,pfx}', 'id_rsa', 'id_ed25519', '*.sqlite3*', '**/.ssh/**', '**/.git/**'] },
  },
  build: { target: 'es2022', sourcemap: false },
})
