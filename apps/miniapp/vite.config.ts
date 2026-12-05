import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** C-05 fikr-mulohaza konteksti (T-118): qaysi versiyadan yuborilgan. */
const version = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

/**
 * Telegram Mini App (MT/MG/MS/C-*). Dev'da `/api` — API'ga proksi (bitta host, 06 §1).
 * Telegram ichida sinash uchun HTTPS tunnel kerak (BotFather'da Web App URL).
 */
export default defineConfig(({ command }) => ({
  // Prod/staging: Caddy `/app/*` ostida (06 §1); dev — ildizda.
  base: command === 'build' ? '/app/' : '/',
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: { conditions: ['development'] },
  server: {
    port: 5174,
    host: true,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: false } },
  },
}));
