// vite.config.ts – Einstellungen für die Entwicklung und das Bauen.
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svelte()],
  server: {
    // Live-Vorschau im Heim-WLAN erreichbar: http://<IP-deines-Rechners>:5173
    host: '0.0.0.0',
    port: 5173,
    strictPort: true, // nie still auf einen anderen Port ausweichen
    // Anfragen an /api während der Entwicklung an den echten Server (Port 8001) weiterreichen
    proxy: { '/api': 'http://127.0.0.1:8001' },
  },
  preview: { host: '0.0.0.0', port: 5174, strictPort: true },
});
