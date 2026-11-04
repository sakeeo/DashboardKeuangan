import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// CSP produksi mengikuti docs/SECURITY.md §1.1. Mode dev melonggarkan script/connect agar HMR Vite berjalan.
const CSP_STRICT = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: local-file:; font-src 'self' data:; connect-src 'none';";
const CSP_DEV = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ws://localhost:*;";
const devCsp = () => ({
  name: 'dev-csp',
  transformIndexHtml(html: string, ctx: { server?: unknown }) { return ctx.server ? html.replace(CSP_STRICT, CSP_DEV) : html; }
});

const alias = {
  '@main': resolve('src/main'),
  '@preload': resolve('src/preload'),
  '@renderer': resolve('src/renderer/src'),
  '@shared': resolve('src/shared')
};

export default defineConfig({
  main: { plugins: [externalizeDepsPlugin()], resolve: { alias } },
  preload: { plugins: [externalizeDepsPlugin({ exclude: ['zod'] })], resolve: { alias } },
  renderer: { plugins: [react(), devCsp()], resolve: { alias } }
});
