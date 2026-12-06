import { CheckCircle2, Circle, Clock3, Repeat, Check, Play, RotateCcw, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useAcoes } from '../hooks/useAcoes.js';
import {
  STATUS_PENDENTE,
  STATUS_EM_ANDAMENTO,
  STATUS_CONCLUIDA,
  FREQUENCIAS,
  tarefaAtrasada,
} from '../lib/carga.js';
import { textoPrazo } from '../lib/datas.js';

export const COR_STATUS = {
  [STATUS_PENDENTE]: 'var(--accent)',
  [STATUS_EM_ANDAMENTO]: '#D4A030',
  [STATUS_CONCLUIDA]: '#4E8A6E',
};
export const COR_PESO = ['#4E8A6E', '#7AAF5A', '#D4A030', '#D07030', '#D0391B'];

function IconeStatus({ status }) {
  const cor = COR_STATUS[status] || 'var(--primary)';
  if (status === STATUS_CONCLUIDA) return <CheckCircle2 size={26} color={cor} />;
  if (status === STATUS_EM_ANDAMENTO) return <Clock3 size={26} color={cor} />;
  return <Circle size={26} color={cor} />;
}

/**
 * Card de tarefa. O corpo abre os detalhes; o status só muda pelos botões
 * (no app antigo, tocar numa tarefa concluída a devolvia para Pendente).
 */
export default function TaskCard({ tarefa, onAbrir }) {
  const { categoriasPorId, nomeDe } = useApp();
  const { pode, mudar } = useAcoes();
  const categoria = categoriasPorId[tarefa.categoriaId];
  const concluida = tarefa.status === STATUS_CONCLUIDA;
  const atrasada = tarefaAtrasada(tarefa);
  const prazo = textoPrazo(tarefa);
  const freq = FREQUENCIAS.find((f) => f.valor === tarefa.frequencia)?.rotulo;
  const podeStatus = pode(tarefa).mudarStatus;
  const corStatus = COR_STATUS[tarefa.status];

  const parar = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  return (
    <article
      className={`task-card ${concluida ? 'is-done' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => onAbrir?.(tarefa.id)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onAbrir?.(tarefa.id))}
    >
      <IconeStatus status={tarefa.status} />

      <div className="task-texto">
        <h3 className="task-titulo">{tarefa.titulo}</h3>
        <div className="task-meta">
          <span className="dot" style={{ background: categoria?.corHex || 'var(--cat-padrao)' }} />
          <span>{categoria?.nome || 'Sem categoria'}</span>
          {prazo && (
            <span className={atrasada ? 'task-atrasada' : ''}>
              {atrasada && <AlertTriangle size={12} />} {prazo}
            </span>
          )}
          {tarefa.recorrente && (
            <span className="task-recorrente" title={freq || 'Recorrente'}>
              <Repeat size={12} /> {freq || 'Recorrente'}
            </span>
          )}
        </div>
        <div className="task-papeis">
          🧠 {nomeDe(tarefa.planejadorId)} planejou · 🤝 {nomeDe(tarefa.executorId)} executa
        </div>
      </div>

      <div className="task-lado">
        <span className="pill" style={{ color: corStatus, background: `color-mix(in srgb, ${corStatus} 14%, transparent)` }}>
          {tarefa.status}
        </span>
        <span className="peso-mini" title={`Peso cognitivo ${tarefa.pesoCognitivo || 1} de 5`} aria-label={`Peso ${tarefa.pesoCognitivo || 1} de 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} style={{ background: n <= (tarefa.pesoCognitivo || 1) ? COR_PESO[(tarefa.pesoCognitivo || 1) - 1] : 'var(--primary-15)' }} />
          ))}
        </span>
        {podeStatus && (
          <div className="task-acoes">
            {tarefa.status === STATUS_PENDENTE && (
              <button className="btn-mini" onClick={parar(() => mudar(tarefa, STATUS_EM_ANDAMENTO))}>
                <Play size={13} /> Iniciar
              </button>
            )}
            {!concluida && (
              <button className="btn-mini btn-mini-ok" onClick={parar(() => mudar(tarefa, STATUS_CONCLUIDA))}>
                <Check size={13} /> Concluir
              </button>
            )}
            {concluida && (
              <button className="btn-mini" onClick={parar(() => mudar(tarefa, STATUS_PENDENTE))}>
                <RotateCcw size={13} /> Reabrir
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
