import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * The published page may only load its own files: no requests to other hosts,
 * no inline or generated scripts. Left out in dev because hot reload needs both.
 */
const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig({
  // Relative paths work on GitHub Pages under any repository name.
  base: './',
  plugins: [react(), contentSecurityPolicy()],
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
});
