import { useEffect, useState } from 'react';
import { ChevronRight, Repeat, Bell, Sparkles } from 'lucide-react';
import Modal from './Modal.jsx';
import { COR_PESO } from './TaskCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { adicionarTarefa, editarTarefa } from '../services/taskService.js';
import { traduzirErro } from '../services/authService.js';
import { FREQUENCIAS } from '../lib/carga.js';
import { prazoDa, paraInputData, paraInputHora, combinarDataHora } from '../lib/datas.js';

const PESO_LABELS = ['Leve', 'Moderado', 'Intenso', 'Pesado', 'Esgotante'];

function estadoInicial(tarefa, uid) {
  if (!tarefa) {
    return {
      titulo: '',
      descricao: '',
      categoriaId: null,
      pesoCognitivo: 2,
      planejadorId: uid,
      executorId: uid,
      recorrente: false,
      frequencia: 'semanal',
      data: '',
      hora: '',
    };
  }
  const prazo = prazoDa(tarefa);
  return {
    titulo: tarefa.titulo || '',
    descricao: tarefa.descricao || '',
    categoriaId: tarefa.categoriaId || null,
    pesoCognitivo: tarefa.pesoCognitivo || 1,
    planejadorId: tarefa.planejadorId,
    executorId: tarefa.executorId,
    recorrente: !!tarefa.recorrente,
    frequencia: tarefa.frequencia || 'semanal',
    data: paraInputData(prazo),
    hora: paraInputHora(prazo, tarefa.prazoComHora),
  };
}

/**
 * "Descarregar Mente": cria ou edita uma tarefa.
 * RF04 — o diferencial: quem PLANEJOU e quem EXECUTA são escolhidos separadamente.
 */
export default function TaskSheet({ aberto, onFechar, tarefa = null }) {
  const { uid, grupoId, membros, categorias, nomeDe } = useApp();
  const { toast } = useUi();
  const [dados, setDados] = useState(() => estadoInicial(tarefa, uid));
  const [passo, setPasso] = useState('form');
  const [enviando, setEnviando] = useState(false);
  const editando = !!tarefa;

  // Só reinicia o formulário ao abrir (ou trocar de tarefa). Depender do objeto
  // `tarefa` apagaria o que a pessoa digitou a cada atualização em tempo real.
  const idDaTarefa = tarefa?.id;
  useEffect(() => {
    if (aberto) {
      setDados(estadoInicial(tarefa, uid));
      setPasso('form');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, idDaTarefa, uid]);

  const set = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }));
  const podeEnviar = dados.titulo.trim().length > 0 && dados.planejadorId && dados.executorId && !enviando;

  async function enviar(e) {
    e.preventDefault();
    if (!podeEnviar) return;
    setEnviando(true);
    try {
      const { data, comHora } = combinarDataHora(dados.data, dados.hora);
      const payload = { ...dados, dataPrazo: data, prazoComHora: comHora };
      if (editando) {
        await editarTarefa(grupoId, tarefa.id, payload, uid);
        toast('Tarefa atualizada.');
        onFechar();
      } else {
        await adicionarTarefa(grupoId, payload, uid);
        setPasso('sucesso');
      }
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
    } finally {
      setEnviando(false);
    }
  }

  const rodape =
    passo === 'form' ? (
      <button type="submit" form="form-tarefa" className="btn btn-accent btn-bloco" disabled={!podeEnviar}>
        {enviando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Adicionar tarefa'}
        {!enviando && <ChevronRight size={20} />}
      </button>
    ) : null;

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo={editando ? 'Editar tarefa' : 'Descarregar Mente'}
      subtitulo={editando ? 'Ajuste o que mudou' : 'Registre o que está na sua cabeça'}
      semCabecalho={passo === 'sucesso'}
      rodape={rodape}
    >
      {passo === 'sucesso' ? (
        <div className="sucesso">
          <div className="sucesso-icone">
            <Sparkles size={44} />
          </div>
          <h2>Mente mais leve!</h2>
          <p>
            “{dados.titulo}” foi registrada — {nomeDe(dados.planejadorId)} planejou, {nomeDe(dados.executorId)} vai executar.
          </p>
          {dados.data && dados.hora && (
            <div className="sucesso-badge">
              <Bell size={16} /> Lembrete 15 min antes do prazo
            </div>
          )}
          <div className="sucesso-acoes">
            <button className="btn btn-ghost" onClick={() => { setDados(estadoInicial(null, uid)); setPasso('form'); }}>
              Adicionar outra
            </button>
            <button className="btn btn-accent" onClick={onFechar}>
              Fechar
            </button>
          </div>
        </div>
      ) : (
        <form id="form-tarefa" className="form-tarefa" onSubmit={enviar}>
          <label className="rotulo">
            O que está pesando?
            <input
              className="input"
              value={dados.titulo}
              onChange={(e) => set('titulo', e.target.value)}
              placeholder="Ex: Agendar dentista das crianças…"
              maxLength={80}
              autoFocus
              required
            />
          </label>

          <label className="rotulo">
            Detalhes (opcional)
            <textarea
              className="input"
              rows={2}
              maxLength={2000}
              value={dados.descricao}
              onChange={(e) => set('descricao', e.target.value)}
              placeholder="Adicione contexto, links ou observações…"
            />
          </label>

          {categorias.length > 0 && (
            <div className="rotulo">
              Categoria
              <div className="chips">
                {categorias.map((c) => {
                  const sel = dados.categoriaId === c.id;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      className={`chip chip-cat ${sel ? 'on' : ''}`}
                      style={{ '--cor': c.corHex }}
                      onClick={() => set('categoriaId', sel ? null : c.id)}
                    >
                      {c.nome}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rotulo">
            🧠 Quem pensou/organizou (Planejador)
            <div className="chips">
              {membros.map((m) => (
                <button
                  type="button"
                  key={m.uid}
                  className={`chip chip-pessoa ${dados.planejadorId === m.uid ? 'on on-primary' : ''}`}
                  onClick={() => set('planejadorId', m.uid)}
                >
                  {nomeDe(m.uid)}
                </button>
              ))}
            </div>
          </div>

          <div className="rotulo">
            🤝 Quem vai executar
            <div className="chips">
              {membros.map((m) => (
                <button
                  type="button"
                  key={m.uid}
                  className={`chip chip-pessoa ${dados.executorId === m.uid ? 'on on-accent' : ''}`}
                  onClick={() => set('executorId', m.uid)}
                >
                  {nomeDe(m.uid)}
                </button>
              ))}
            </div>
          </div>

          <div className="rotulo">
            <span className="peso-cab">
              Peso cognitivo
              <b style={{ color: COR_PESO[dados.pesoCognitivo - 1] }}>{PESO_LABELS[dados.pesoCognitivo - 1]}</b>
            </span>
            <div className="peso-barras" role="radiogroup" aria-label="Peso cognitivo">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  role="radio"
                  aria-checked={dados.pesoCognitivo === n}
                  aria-label={`${n} — ${PESO_LABELS[n - 1]}`}
                  className="peso-barra"
                  onClick={() => set('pesoCognitivo', n)}
                >
                  <span
                    style={{
                      height: 10 + n * 6,
                      background: n <= dados.pesoCognitivo ? COR_PESO[dados.pesoCognitivo - 1] : 'var(--primary-15)',
                    }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="rotulo">
            Prazo (opcional)
            <div className="linha-2">
              <input className="input" type="date" value={dados.data} onChange={(e) => set('data', e.target.value)} aria-label="Data do prazo" />
              <input
                className="input"
                type="time"
                value={dados.hora}
                disabled={!dados.data}
                onChange={(e) => set('hora', e.target.value)}
                aria-label="Hora do prazo"
              />
            </div>
            {dados.data && dados.hora && <small className="dica">🔔 O executor recebe um lembrete 15 min antes (com o site aberto).</small>}
          </div>

          <button type="button" className="toggle-card" onClick={() => set('recorrente', !dados.recorrente)} aria-pressed={dados.recorrente}>
            <span className="toggle-info">
              <Repeat size={20} />
              <span>
                <b>Tarefa recorrente</b>
                <small>Ao concluir, a próxima já nasce com o rodízio automático</small>
              </span>
            </span>
            <span className={`switch ${dados.recorrente ? 'on' : ''}`}>
              <i />
            </span>
          </button>

          {dados.recorrente && (
            <div className="chips">
              {FREQUENCIAS.map((f) => (
                <button
                  type="button"
                  key={f.valor}
                  className={`chip chip-pessoa ${dados.frequencia === f.valor ? 'on on-primary' : ''}`}
                  onClick={() => set('frequencia', f.valor)}
                >
                  {f.rotulo}
                </button>
              ))}
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}
