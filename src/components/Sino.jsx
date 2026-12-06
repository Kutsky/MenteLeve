import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useSheets } from '../context/SheetsContext.jsx';
import { estaConcluida, tarefaAtrasada } from '../lib/carga.js';
import { prazoDa, mesmoDia, toDate, textoPrazo } from '../lib/datas.js';
import { avisoDoNavegadorDisponivel, pedirPermissaoNavegador } from '../hooks/useLembretes.js';

const chaveVisto = (uid) => `ml_notificacoes_vistas_${uid}`;

function lerVisto(uid) {
  try {
    return Number(localStorage.getItem(chaveVisto(uid))) || 0;
  } catch {
    return 0;
  }
}

/** Sino do cabeçalho: atrasadas, vencendo hoje e tarefas novas atribuídas a você (RF06). */
export default function Sino() {
  const { tarefas, uid, nomeDe } = useApp();
  const { abrirTarefa } = useSheets();
  const [aberto, setAberto] = useState(false);
  const [visto, setVisto] = useState(() => lerVisto(uid));
  const [permissao, setPermissao] = useState(avisoDoNavegadorDisponivel() ? Notification.permission : 'indisponivel');
  const caixa = useRef(null);

  const { atrasadas, hoje, novas } = useMemo(() => {
    const agora = new Date();
    const minhas = tarefas.filter((t) => t.executorId === uid && !estaConcluida(t));
    return {
      atrasadas: minhas.filter((t) => tarefaAtrasada(t, agora)),
      hoje: minhas.filter((t) => {
        const p = prazoDa(t);
        return p && mesmoDia(p, agora) && !tarefaAtrasada(t, agora);
      }),
      novas: minhas.filter((t) => t.criadoPor && t.criadoPor !== uid && (toDate(t.createdAt)?.getTime() ?? Date.now()) > visto),
    };
  }, [tarefas, uid, visto]);

  const total = atrasadas.length + hoje.length + novas.length;

  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => caixa.current && !caixa.current.contains(e.target) && setAberto(false);
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);

  function alternar() {
    if (aberto) {
      // ao fechar, as "novas" passam a contar como vistas
      const agora = Date.now();
      setVisto(agora);
      try {
        localStorage.setItem(chaveVisto(uid), String(agora));
      } catch {
        // tudo bem
      }
    }
    setAberto((a) => !a);
  }

  async function ativarAvisos() {
    setPermissao(await pedirPermissaoNavegador());
  }

  function abrir(id) {
    setAberto(false);
    abrirTarefa(id);
  }

  const Grupo = ({ titulo, lista, cor }) =>
    lista.length > 0 && (
      <div className="sino-grupo">
        <h4 style={{ color: cor }}>{titulo}</h4>
        {lista.map((t) => (
          <button key={t.id} className="sino-item" onClick={() => abrir(t.id)}>
            <span>{t.titulo}</span>
            <small>{titulo === 'Novas para você' ? `de ${nomeDe(t.criadoPor)}` : textoPrazo(t)}</small>
          </button>
        ))}
      </div>
    );

  return (
    <div className="sino" ref={caixa}>
      <button className="sino-btn" onClick={alternar} aria-label={`Avisos${total ? ` (${total})` : ''}`} aria-expanded={aberto}>
        {total > 0 ? <BellRing size={22} /> : <Bell size={22} />}
        {total > 0 && <span className="sino-badge">{total > 9 ? '9+' : total}</span>}
      </button>

      {aberto && (
        <div className="sino-painel" role="dialog" aria-label="Avisos">
          <h3>Avisos</h3>
          {total === 0 && <p className="vazio-mini">Tudo em dia por aqui. 🌿</p>}
          <Grupo titulo="Atrasadas" lista={atrasadas} cor="var(--accent)" />
          <Grupo titulo="Vencem hoje" lista={hoje} cor="#B07A10" />
          <Grupo titulo="Novas para você" lista={novas} cor="var(--primary)" />

          {permissao !== 'indisponivel' && permissao !== 'granted' && permissao !== 'denied' && (
            <button className="btn btn-ghost btn-bloco" onClick={ativarAvisos}>
              Ativar avisos do navegador
            </button>
          )}
          {permissao === 'denied' && <small className="dica">Os avisos do navegador estão bloqueados nas configurações do site.</small>}
        </div>
      )}
    </div>
  );
}
