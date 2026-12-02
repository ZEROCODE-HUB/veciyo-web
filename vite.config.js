import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    // `@/` es `src/`, como en la app (01/12/2026): lo usan los textos (`@/lib/idioma`).
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
