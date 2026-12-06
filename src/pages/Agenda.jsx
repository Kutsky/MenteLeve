import { useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useSheets } from '../context/SheetsContext.jsx';
import { agruparAgenda, GRUPOS_AGENDA, estaConcluida } from '../lib/carga.js';
import { textoPrazo, formatarDataCurta, prazoDa } from '../lib/datas.js';

/**
 * Linha do tempo de antecipação (Objetivo 2): mostra o que vem por aí,
 * agrupado por proximidade do prazo, para a família se preparar antes.
 */
export default function Agenda() {
  const { tarefas, uid, categoriasPorId, nomeDe } = useApp();
  const { abrirTarefa } = useSheets();
  const [escopo, setEscopo] = useState('minhas');

  const grupos = useMemo(() => {
    const base = escopo === 'minhas' ? tarefas.filter((t) => t.executorId === uid || t.planejadorId === uid) : tarefas;
    return agruparAgenda(base);
  }, [tarefas, escopo, uid]);

  const total = GRUPOS_AGENDA.reduce((s, g) => s + grupos[g.chave].length, 0);

  return (
    <div className="pagina">
      <header className="pagina-cab">
        <div>
          <h1>Agenda</h1>
          <p>O que vem por aí, para ninguém ser pego de surpresa</p>
        </div>
      </header>

      <div className="chips" role="group" aria-label="Escopo">
        <button className={`chip ${escopo === 'minhas' ? 'on on-primary' : ''}`} onClick={() => setEscopo('minhas')}>
          Envolvem você
        </button>
        <button className={`chip ${escopo === 'todas' ? 'on on-primary' : ''}`} onClick={() => setEscopo('todas')}>
          Toda a família
        </button>
      </div>

      {total === 0 && (
        <div className="vazio vazio-grande">
          <CalendarCheck size={40} />
          <p>Nada pendente por aqui. Aproveite a leveza! 🌿</p>
        </div>
      )}

      <div className="timeline">
        {GRUPOS_AGENDA.map(({ chave, rotulo }) => {
          const lista = grupos[chave];
          if (lista.length === 0) return null;
          return (
            <section key={chave} className={`tl-grupo tl-${chave}`}>
              <h2>
                {rotulo} <small>{lista.length}</small>
              </h2>
              <ul>
                {lista.map((t) => {
                  const cat = categoriasPorId[t.categoriaId];
                  const prazo = prazoDa(t);
                  return (
                    <li key={t.id}>
                      <button className="tl-item" onClick={() => abrirTarefa(t.id)}>
                        <span className="tl-data">
                          {prazo ? (
                            <>
                              <b>{textoPrazo(t)}</b>
                              {(chave === 'semana' || chave === 'depois' || chave === 'atrasadas') && <small>{formatarDataCurta(prazo)}</small>}
                            </>
                          ) : (
                            <b>—</b>
                          )}
                        </span>
                        <span className="tl-corpo">
                          <strong>{t.titulo}</strong>
                          <small>
                            <i className="dot" style={{ background: cat?.corHex || 'var(--cat-padrao)' }} /> {cat?.nome || 'Sem categoria'} · 🧠 {nomeDe(t.planejadorId)} · 🤝 {nomeDe(t.executorId)}
                            {estaConcluida(t) ? ' · concluída' : ''}
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
