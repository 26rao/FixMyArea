import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GOOGLE_MAPS_PLATFORM_KEY': JSON.stringify(
        process.env.GOOGLE_MAPS_PLATFORM_KEY || ''
      ),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify — file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              // ── CRITICAL FIX: Ignore db.json and all server-written files ─────────
              // The Express backend writes db.json every 3 seconds (polling fallback).
              // Without this rule, Vite triggers a full page reload on each write —
              // observed as "page reload db.json (x77)" which crashes the UX.
              ignored: [
                '**/db.json',
                '**/db.json~',
                '**/.codex-dev.*.log',
                '**/node_modules/**',
                '**/dist/**',
              ],
            },
    },
  };
});
