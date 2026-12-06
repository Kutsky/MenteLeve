import { useMemo, useState } from 'react';
import Donut from '../components/Donut.jsx';
import TaskCard from '../components/TaskCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useSheets } from '../context/SheetsContext.jsx';
import { calcularCarga, insightDeEquilibrio, estaConcluida, PERIODOS } from '../lib/carga.js';
import { dataDeHoje } from '../lib/datas.js';

export const PALETA_MEMBROS = ['#324E44', '#D0391B', '#2E7D9B', '#7A5C2E', '#B44F7E', '#5A4A8A', '#D4A030', '#3A7A6A'];

export default function Dashboard() {
  const { perfil, uid, membros, tarefas, nomeDe, primeiroNome } = useApp();
  const { abrirTarefa } = useSheets();
  const [periodo, setPeriodo] = useState('mes');
  const [apenasAtivas, setApenasAtivas] = useState(false);

  const carga = useMemo(
    () => calcularCarga(membros, tarefas, { periodo, apenasAtivas }),
    [membros, tarefas, periodo, apenasAtivas]
  );
  const corDe = (id) => PALETA_MEMBROS[Math.max(0, membros.findIndex((m) => m.uid === id)) % PALETA_MEMBROS.length];
  const minha = carga.linhas.find((l) => l.uid === uid);
  const insight = insightDeEquilibrio(carga, nomeDe);

  const ativas = tarefas.filter((t) => !estaConcluida(t));
  const paraEuExecutar = ativas.filter((t) => t.executorId === uid);
  const planejeiParaOutros = ativas.filter((t) => t.planejadorId === uid && t.executorId !== uid);
  const resto = ativas.filter((t) => t.planejadorId !== uid && t.executorId !== uid);

  const Lista = ({ lista, vazio }) =>
    lista.length === 0 ? (
      vazio ? <p className="vazio-mini">{vazio}</p> : null
    ) : (
      <div className="lista-tarefas">
        {lista.map((t) => (
          <TaskCard key={t.id} tarefa={t} onAbrir={abrirTarefa} />
        ))}
      </div>
    );

  const Grafico = ({ titulo, subtitulo, campo, pct, valorMeu }) => (
    <div className="card card-grafico">
      <h3>{titulo}</h3>
      <small>{subtitulo}</small>
      <Donut
        segments={carga.linhas.map((l) => ({ value: l[campo], color: corDe(l.uid) }))}
        centerValue={`${valorMeu}%`}
        centerLabel="Você"
      />
      <ul className="legenda">
        {carga.linhas.map((l) => (
          <li key={l.uid}>
            <i style={{ background: corDe(l.uid) }} />
            <span>{nomeDe(l.uid)}</span>
            <b>{l[pct]}%</b>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="pagina">
      <header className="pagina-cab">
        <div>
          <h1>Olá, {primeiroNome(perfil?.nome) || 'você'}</h1>
          <p>{dataDeHoje()}</p>
        </div>
      </header>

      <section className="painel">
        <div className="painel-controles">
          <div className="chips" role="group" aria-label="Período">
            {PERIODOS.map((p) => (
              <button key={p.valor} className={`chip ${periodo === p.valor ? 'on on-primary' : ''}`} onClick={() => setPeriodo(p.valor)}>
                {p.rotulo}
              </button>
            ))}
          </div>
          <label className="check-inline">
            <input type="checkbox" checked={apenasAtivas} onChange={(e) => setApenasAtivas(e.target.checked)} />
            Só tarefas ativas
          </label>
        </div>

        <div className="graficos">
          <Grafico titulo="🧠 Carga Mental" subtitulo="Quem planeja" campo="planejamento" pct="pctPlanejamento" valorMeu={minha?.pctPlanejamento ?? 0} />
          <Grafico titulo="🤝 Trabalho Físico" subtitulo="Quem executa" campo="execucao" pct="pctExecucao" valorMeu={minha?.pctExecucao ?? 0} />
        </div>

        {insight && <p className="insight">{insight}</p>}
        <p className="nota-periodo">
          {periodo === 'tudo' ? 'Todas as tarefas' : `Tarefas ativas + concluídas nos últimos ${PERIODOS.find((p) => p.valor === periodo).dias} dias`}, pesadas pelo peso cognitivo.
        </p>
      </section>

      <section className="secao">
        <h2>Para eu executar</h2>
        <Lista lista={paraEuExecutar} vazio="Nenhuma tarefa pra você fazer. 🎉" />
      </section>

      <section className="secao">
        <h2>Você planejou, outra pessoa executa</h2>
        <Lista lista={planejeiParaOutros} vazio="Nada por aqui ainda." />
      </section>

      {resto.length > 0 && (
        <section className="secao">
          <h2>Resto da família</h2>
          <Lista lista={resto} />
        </section>
      )}
    </div>
  );
}
