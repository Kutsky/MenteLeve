// Substitui "firebase/app" no modo demo.
const app = { name: '[demo]', options: {} };
export const initializeApp = () => app;
export const getApps = () => [app];
export const getApp = () => app;
