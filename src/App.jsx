import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './context/AppContext.jsx';
import Layout from './components/Layout.jsx';
import Splash from './pages/Splash.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import GrupoSetup from './pages/GrupoSetup.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Tarefas from './pages/Tarefas.jsx';
import Agenda from './pages/Agenda.jsx';
import Mural from './pages/Mural.jsx';
import Perfil from './pages/Perfil.jsx';

const TEMPO_MINIMO_SPLASH_MS = 1200;
const CHAVE_ONBOARDING = 'ml_onboarding_visto';

function lerOnboarding() {
  try {
    return localStorage.getItem(CHAVE_ONBOARDING) === 'true';
  } catch {
    return true;
  }
}

/**
 * O que mostrar na raiz:
 *  1. Splash enquanto o login/perfil carregam (mínimo ~1,2 s)
 *  2. Onboarding na primeiríssima visita
 *  3. Login/Cadastro se não há usuário
 *  4. "Criar ou entrar em um grupo" se há usuário sem grupo
 *  5. O app (com menu lateral no notebook e menu inferior no celular)
 */
export default function App() {
  const { status } = useApp();
  const [tempoPassou, setTempoPassou] = useState(false);
  const [onboardingVisto, setOnboardingVisto] = useState(lerOnboarding);

  useEffect(() => {
    const id = setTimeout(() => setTempoPassou(true), TEMPO_MINIMO_SPLASH_MS);
    return () => clearTimeout(id);
  }, []);

  function concluirOnboarding() {
    setOnboardingVisto(true);
    try {
      localStorage.setItem(CHAVE_ONBOARDING, 'true');
    } catch {
      // na pior das hipóteses o onboarding aparece de novo
    }
  }

  if (status === 'carregando' || !tempoPassou) return <Splash />;
  if (!onboardingVisto) return <Onboarding onFinalizar={concluirOnboarding} />;

  if (status === 'anonimo') {
    return (
      <Routes>
        <Route path="/entrar" element={<Login />} />
        <Route path="/cadastro" element={<Signup />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    );
  }

  if (status === 'semGrupo') return <GrupoSetup />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="tarefas" element={<Tarefas />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="mural" element={<Mural />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
