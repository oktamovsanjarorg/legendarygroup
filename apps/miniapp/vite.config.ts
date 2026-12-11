import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** T-242: ilova uslubi logotipdan keyin ulanadi — `<head>`da tursa, logotip ham uni kutib qolardi. */
const stylesAfterSplash: Plugin = {
  name: 'lg-styles-after-splash',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => {
      const link = /\s*<link rel="stylesheet"[^>]*>/.exec(html)?.[0];
      return link
        ? html.replace(link, '').replace('<div id="root">', `${link.trim()}\n    <div id="root">`)
        : html;
    },
  },
};

/**
 * Telegram Mini App (MT/MG/MS/C-*). Dev'da `/api` — API'ga proksi (bitta host, 06 §1).
 * Telegram ichida sinash uchun HTTPS tunnel kerak (BotFather'da Web App URL).
 */
export default defineConfig(({ command }) => ({
  // Prod/staging: Caddy `/app/*` ostida (06 §1); dev — ildizda.
  base: command === 'build' ? '/app/' : '/',
  plugins: [react(), tailwindcss(), stylesAfterSplash],
  resolve: { conditions: ['development'] },
  build: {
    rolldownOptions: {
      output: {
        // T-242: zod faqat formali ekranlarga kerak — umumiy bo'lakka qo'shilib, ochilishni cho'zmasin.
        codeSplitting: { groups: [{ name: 'zod', test: /node_modules[\\/]zod[\\/]/ }] },
      },
    },
  },
  server: {
    port: 5174,
    host: true,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: false } },
  },
}));
