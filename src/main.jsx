import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import './styles.css';
import App from './App.jsx';
import ConfigNecessaria from './pages/ConfigNecessaria.jsx';
import { AppProvider } from './context/AppContext.jsx';
import { UiProvider } from './context/UiContext.jsx';
import { configurado } from './firebase.js';
import { capturarConviteDaUrl } from './lib/convite.js';

capturarConviteDaUrl();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {configurado ? (
      <BrowserRouter>
        <UiProvider>
          <AppProvider>
            <App />
          </AppProvider>
        </UiProvider>
      </BrowserRouter>
    ) : (
      <ConfigNecessaria />
    )}
  </StrictMode>
);
