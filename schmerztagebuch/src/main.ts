// main.ts – Einstiegspunkt: lädt das Aussehen und startet die App.
import { mount } from 'svelte';
import './app.css';
import './kontrast.css';
import App from './App.svelte';
import { IST_APP } from './lib/basis';

const app = mount(App, { target: document.getElementById('app')! });

// Offline-Hilfsprogramm (Service Worker) – der Browser erlaubt es nur bei sicherer Verbindung (HTTPS).
// In der Android-App unnötig: dort liegt die Oberfläche ohnehin im Handy.
if (!IST_APP && 'serviceWorker' in navigator && window.isSecureContext && location.protocol === 'https:') {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* ohne: die App läuft trotzdem, nur nicht offline */ });
}

export default app;
