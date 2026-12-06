import { useEffect, useState } from 'react';
import { Pencil, Trash2, Send, Repeat, Check, Play, RotateCcw, MessageCircle, History } from 'lucide-react';
import Modal from './Modal.jsx';
import { COR_STATUS, COR_PESO } from './TaskCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { useAcoes } from '../hooks/useAcoes.js';
import {
  escutarComentarios,
  escutarHistorico,
  adicionarComentario,
  excluirTarefa,
} from '../services/taskService.js';
import { traduzirErro } from '../services/authService.js';
import { STATUS_PENDENTE, STATUS_EM_ANDAMENTO, STATUS_CONCLUIDA, FREQUENCIAS } from '../lib/carga.js';
import { toDate, relativo, formatarData, formatarHora, prazoDa } from '../lib/datas.js';

const PESO_LABELS = ['Leve', 'Moderado', 'Intenso', 'Pesado', 'Esgotante'];

function textoDoLog(h, nomeDe) {
  const quem = nomeDe(h.autorId);
  if (h.tipo === 'criada') return `${quem} criou a tarefa`;
  if (h.tipo === 'editada') return `${quem} editou a tarefa`;
  if (h.tipo === 'status') return `${quem} mudou de “${h.de}” para “${h.para}”`;
  if (h.tipo === 'rodizio') return `Rodízio automático: ${nomeDe(h.para)} executa esta ocorrência`;
  return `${quem} fez uma alteração`;
}

export default function TaskDetail({ tarefaId, onFechar, onEditar }) {
  const { tarefas, grupoId, uid, categoriasPorId, nomeDe } = useApp();
  const { toast, confirmar } = useUi();
  const { pode, mudar } = useAcoes();
  const tarefa = tarefas.find((t) => t.id === tarefaId);
  const [comentarios, setComentarios] = useState([]);
  const [historico, setHistorico] = useState([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!tarefaId || !grupoId) return undefined;
    setComentarios([]);
    setHistorico([]);
    const a = escutarComentarios(grupoId, tarefaId, setComentarios, () => {});
    const b = escutarHistorico(grupoId, tarefaId, setHistorico, () => {});
    return () => {
      a();
      b();
    };
  }, [grupoId, tarefaId]);

  // Se a tarefa for apagada por outra pessoa enquanto está aberta
  useEffect(() => {
    if (tarefaId && !tarefa && tarefas.length > 0) onFechar();
  }, [tarefaId, tarefa, tarefas.length, onFechar]);

  if (!tarefa) return <Modal aberto={!!tarefaId} onFechar={onFechar} titulo="Tarefa" />;

  const perm = pode(tarefa);
  const categoria = categoriasPorId[tarefa.categoriaId];
  const prazo = prazoDa(tarefa);
  const freq = FREQUENCIAS.find((f) => f.valor === tarefa.frequencia)?.rotulo;
  const peso = tarefa.pesoCognitivo || 1;

  async function enviarComentario(e) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    try {
      await adicionarComentario(grupoId, tarefa.id, { autorId: uid, texto });
      setTexto('');
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
    } finally {
      setEnviando(false);
    }
  }

  async function excluir() {
    const ok = await confirmar({
      titulo: 'Excluir tarefa?',
      texto: `“${tarefa.titulo}” será apagada junto com os comentários e o histórico. Isso não pode ser desfeito.`,
      confirmar: 'Excluir',
      perigo: true,
    });
    if (!ok) return;
    try {
      await excluirTarefa(grupoId, tarefa.id);
      toast('Tarefa excluída.');
      onFechar();
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
    }
  }

  return (
    <Modal aberto={!!tarefaId} onFechar={onFechar} titulo={tarefa.titulo} subtitulo={categoria?.nome || 'Sem categoria'}>
      <div className="detalhe">
        <div className="detalhe-linha">
          <span className="pill" style={{ color: COR_STATUS[tarefa.status], background: `color-mix(in srgb, ${COR_STATUS[tarefa.status]} 14%, transparent)` }}>
            {tarefa.status}
          </span>
          {tarefa.recorrente && (
            <span className="pill pill-neutra">
              <Repeat size={12} /> {freq || 'Recorrente'}
            </span>
          )}
          <span className="pill pill-neutra" style={{ color: COR_PESO[peso - 1] }}>
            Peso {peso} · {PESO_LABELS[peso - 1]}
          </span>
        </div>

        {tarefa.descricao && <p className="detalhe-desc">{tarefa.descricao}</p>}

        <dl className="detalhe-grade">
          <div>
            <dt>🧠 Planejou</dt>
            <dd>{nomeDe(tarefa.planejadorId)}</dd>
          </div>
          <div>
            <dt>🤝 Executa</dt>
            <dd>{nomeDe(tarefa.executorId)}</dd>
          </div>
          <div>
            <dt>Prazo</dt>
            <dd>{prazo ? `${formatarData(prazo)}${tarefa.prazoComHora ? ` às ${formatarHora(prazo)}` : ''}` : 'Sem prazo'}</dd>
          </div>
          <div>
            <dt>Concluída em</dt>
            <dd>{toDate(tarefa.dataConclusao) ? formatarData(toDate(tarefa.dataConclusao)) : '—'}</dd>
          </div>
        </dl>

        <div className="detalhe-acoes">
          {perm.mudarStatus && tarefa.status === STATUS_PENDENTE && (
            <button className="btn btn-ghost" onClick={() => mudar(tarefa, STATUS_EM_ANDAMENTO)}>
              <Play size={16} /> Iniciar
            </button>
          )}
          {perm.mudarStatus && tarefa.status !== STATUS_CONCLUIDA && (
            <button className="btn btn-accent" onClick={() => mudar(tarefa, STATUS_CONCLUIDA)}>
              <Check size={16} /> Concluir
            </button>
          )}
          {perm.mudarStatus && tarefa.status === STATUS_CONCLUIDA && (
            <button className="btn btn-ghost" onClick={() => mudar(tarefa, STATUS_PENDENTE)}>
              <RotateCcw size={16} /> Reabrir
            </button>
          )}
          {perm.editarTarefa && (
            <button className="btn btn-ghost" onClick={() => onEditar(tarefa)}>
              <Pencil size={16} /> Editar
            </button>
          )}
          {perm.excluirTarefa && (
            <button className="btn btn-ghost btn-texto-perigo" onClick={excluir}>
              <Trash2 size={16} /> Excluir
            </button>
          )}
        </div>

        <section className="detalhe-secao">
          <h3>
            <MessageCircle size={16} /> Comentários {comentarios.length > 0 && <small>({comentarios.length})</small>}
          </h3>
          {comentarios.length === 0 && <p className="vazio-mini">Nenhum comentário ainda.</p>}
          <ul className="comentarios">
            {comentarios.map((c) => (
              <li key={c.id} className={c.autorId === uid ? 'meu' : ''}>
                <b>{nomeDe(c.autorId)}</b>
                <span>{c.texto}</span>
                <small>{relativo(toDate(c.createdAt))}</small>
              </li>
            ))}
          </ul>
          <form className="comentar" onSubmit={enviarComentario}>
            <input
              className="input"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Escreva um comentário…"
              maxLength={300}
            />
            <button className="icon-btn icon-btn-accent" disabled={!texto.trim() || enviando} aria-label="Enviar comentário">
              <Send size={18} />
            </button>
          </form>
        </section>

        <section className="detalhe-secao">
          <h3>
            <History size={16} /> Histórico
          </h3>
          <ul className="historico">
            {historico.length === 0 && <li className="vazio-mini">Sem registros.</li>}
            {historico.map((h) => (
              <li key={h.id}>
                <span>{textoDoLog(h, nomeDe)}</span>
                <small>{relativo(toDate(h.createdAt))}</small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
