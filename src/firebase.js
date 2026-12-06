// Inicialização do Firebase (SDK web). As chaves vêm do arquivo .env (veja
// .env.example). Elas NÃO são secretas: quem protege os dados são as regras
// do Firestore (firestore.rules), não este arquivo.
//
// No modo demo (`npm run demo`) o Vite troca os módulos "firebase/*" por
// versões em memória (src/demo), então nada aqui toca o banco de verdade.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const env = import.meta.env;

export const modoDemo = env.VITE_DEMO === '1';

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** false quando o .env ainda não foi preenchido (o site mostra um aviso em vez de quebrar). */
export const configurado = modoDemo || Boolean(firebaseConfig.apiKey && firebaseConfig.appId);

let app = null;
let auth = null;
let db = null;

if (configurado) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };
