import { defineConfig } from 'vite';
import pwa from './pwa-plugin.js';

// Relative base so the build works under any GitHub Pages path.
export default defineConfig({ plugins: [pwa()], base: './' });
