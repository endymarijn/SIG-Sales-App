// ============================================================
// config.js — Eenmalige configuratie (admin invullen)
//
// GOOGLE AGENDA:
//   Stap 1: Ga naar console.cloud.google.com
//   Stap 2: Nieuw project → APIs & Services → Enable → Google Calendar API
//   Stap 3: Credentials → Create → OAuth 2.0 Client ID → Web application
//   Stap 4: Voeg toe onder "Authorized JavaScript origins":
//           http://localhost:5500  (voor VS Code Live Server)
//           https://jouw-domein.nl  (later, productie)
//   Stap 5: Kopieer de Client ID hieronder
//   Stap 6: Klaar — collega's hoeven niets te doen, alleen op "Koppelen" klikken
//
// MONGODB:
//   Stap 1: Start de backend: cd backend && npm install && npm start
//   Stap 2: Vul de MongoDB URI in backend/.env (zie backend/README)
//   Stap 3: Backend draait op http://localhost:3001
// ============================================================

const SIG_CONFIG = {
  // ─── GOOGLE AGENDA ───────────────────────────────────────────
  // Vul hier de OAuth Client ID in na aanmaken in Google Cloud Console.
  // Dit is GEEN geheim — het is bedoeld om publiek in de code te staan.
  GOOGLE_CLIENT_ID: '981090900735-504el4bfhuoujdk1m7717rcdd6e1i9i3.apps.googleusercontent.com',



  // ─── BACKEND API ─────────────────────────────────────────────
  // URL van de lokale backend (MongoDB koppeling).
  // Tijdens ontwikkeling: http://localhost:3001
  // Op een server: https://api.jouw-domein.nl
  API_URL: 'http://localhost:3001',

  // Als de backend niet bereikbaar is, valt de app terug op localStorage.
  // Zet op true om alleen localStorage te gebruiken (geen backend).
  FORCE_LOCAL_ONLY: false,
};
