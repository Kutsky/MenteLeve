import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, CheckCircle2, CalendarDays, MessageSquareText, User, Leaf, Plus } from 'lucide-react';
import Sino from './Sino.jsx';
import { SheetsProvider, useSheets } from '../context/SheetsContext.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useLembretes } from '../hooks/useLembretes.js';
import { permissoes } from '../lib/carga.js';

const ITENS = [
  { para: '/', rotulo: 'Início', Icone: LayoutDashboard, fim: true },
  { para: '/tarefas', rotulo: 'Tarefas', Icone: CheckCircle2 },
  { para: '/agenda', rotulo: 'Agenda', Icone: CalendarDays },
  { para: '/mural', rotulo: 'Mural', Icone: MessageSquareText },
  { para: '/perfil', rotulo: 'Perfil', Icone: User },
];

function Casca() {
  const { perfil, papel, uid, grupo, erro, limparErro } = useApp();
  const { novaTarefa } = useSheets();
  const podeCriar = permissoes({ papel, uid }).criarTarefa;
  useLembretes();

  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <span className="marca-icone">
            <Leaf size={22} />
          </span>
          <div>
            <strong>MenteLeve</strong>
            <small>{grupo?.nomeFamilia || 'Sua família'}</small>
          </div>
        </div>

        <nav aria-label="Principal">
          {ITENS.map(({ para, rotulo, Icone, fim }) => (
            <NavLink key={para} to={para} end={fim} className={({ isActive }) => `nav-item ${isActive ? 'ativo' : ''}`}>
              <Icone size={22} />
              <span>{rotulo}</span>
            </NavLink>
          ))}
        </nav>

        {podeCriar && (
          <button className="btn btn-accent btn-bloco lateral-nova" onClick={novaTarefa}>
            <Plus size={20} /> Descarregar mente
          </button>
        )}

        <div className="lateral-usuario">
          <span className="avatar-mini">{(perfil?.nome || '?').charAt(0).toUpperCase()}</span>
          <div>
            <b>{perfil?.nome || 'Usuário'}</b>
            <small>{papel}</small>
          </div>
          <Sino />
        </div>
      </aside>

      <header className="topo-mobile">
        <div className="marca">
          <span className="marca-icone">
            <Leaf size={20} />
          </span>
          <strong>MenteLeve</strong>
        </div>
        <Sino />
      </header>

      <main className="conteudo">
        {erro && (
          <div className="faixa-erro" role="alert">
            <span>
              Problema ao falar com o banco de dados ({erro.code || 'erro'}).{' '}
              {erro.code === 'permission-denied' ? 'Confira as regras do Firestore.' : 'Verifique a conexão e recarregue a página.'}
            </span>
            <button className="btn-link" onClick={limparErro}>
              Dispensar
            </button>
          </div>
        )}
        <Outlet />
      </main>

      {podeCriar && (
        <button className="fab" onClick={novaTarefa} aria-label="Descarregar mente: nova tarefa">
          <Plus size={30} strokeWidth={2.5} />
        </button>
      )}

      <nav className="nav-baixo" aria-label="Principal (celular)">
        {ITENS.map(({ para, rotulo, Icone, fim }) => (
          <NavLink key={para} to={para} end={fim} className={({ isActive }) => `nav-baixo-item ${isActive ? 'ativo' : ''}`}>
            <Icone size={24} />
            <span>{rotulo}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function Layout() {
  return (
    <SheetsProvider>
      <Casca />
    </SheetsProvider>
  );
}
