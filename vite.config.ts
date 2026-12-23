import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: mode === 'github' ? '/game-development-homework/' : '/',
  server: {
    host: true,
  },
}));
