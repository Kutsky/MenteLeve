import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const demo = (p) => fileURLToPath(new URL(`./src/demo/${p}`, import.meta.url));

// `npm run demo` (modo demo): troca o Firebase por uma versão em memória,
// para testar o site sem internet e sem mexer no banco de verdade.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve:
    mode === 'demo'
      ? {
          alias: {
            'firebase/app': demo('fakeApp.js'),
            'firebase/auth': demo('fakeAuth.js'),
            'firebase/firestore': demo('fakeFirestore.js'),
          },
        }
      : {},
}));
