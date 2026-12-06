import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import TaskCard from '../components/TaskCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useSheets } from '../context/SheetsContext.jsx';
import { permissoes, estaConcluida } from '../lib/carga.js';

const FILTROS = ['Ativas', 'Concluídas', 'Recorrentes', 'Todas'];

export default function Tarefas() {
  const { tarefas, uid, papel, categorias, membros, nomeDe, categoriasPorId } = useApp();
  const { novaTarefa, abrirTarefa } = useSheets();
  const [filtro, setFiltro] = useState('Ativas');
  const [categoriaId, setCategoriaId] = useState('');
  const [pessoa, setPessoa] = useState(''); // '' = todos, 'eu' = minhas, ou uid
  const [busca, setBusca] = useState('');
  const podeCriar = permissoes({ papel, uid }).criarTarefa;

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return tarefas.filter((t) => {
      if (filtro === 'Ativas' && estaConcluida(t)) return false;
      if (filtro === 'Concluídas' && !estaConcluida(t)) return false;
      if (filtro === 'Recorrentes' && !t.recorrente) return false;
      if (categoriaId && t.categoriaId !== categoriaId) return false;
      if (pessoa && t.executorId !== (pessoa === 'eu' ? uid : pessoa)) return false;
      if (termo) {
        const texto = `${t.titulo} ${t.descricao || ''} ${categoriasPorId[t.categoriaId]?.nome || ''}`.toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [tarefas, filtro, categoriaId, pessoa, busca, uid, categoriasPorId]);

  const vazio =
    filtro === 'Concluídas'
      ? 'Ainda não há tarefas concluídas.'
      : filtro === 'Recorrentes'
        ? 'Nenhuma tarefa recorrente cadastrada.'
        : tarefas.length === 0
          ? 'Nenhuma tarefa ainda. Que tal descarregar a mente?'
          : 'Nenhuma tarefa com esses filtros. 🎉';

  return (
    <div className="pagina">
      <header className="pagina-cab">
        <div>
          <h1>Tarefas</h1>
          <p>{tarefas.filter((t) => !estaConcluida(t)).length} em aberto · {tarefas.filter(estaConcluida).length} concluídas</p>
        </div>
        {podeCriar && (
          <button className="btn btn-accent btn-desktop" onClick={novaTarefa}>
            <Plus size={18} /> Nova tarefa
          </button>
        )}
      </header>

      <div className="filtros">
        <div className="chips" role="group" aria-label="Situação">
          {FILTROS.map((f) => (
            <button key={f} className={`chip ${filtro === f ? 'on on-primary' : ''}`} onClick={() => setFiltro(f)}>
              {f}
            </button>
          ))}
        </div>

        <div className="filtros-linha">
          <label className="busca">
            <Search size={16} />
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tarefa…" aria-label="Buscar tarefa" />
          </label>
          <select className="input input-select" value={pessoa} onChange={(e) => setPessoa(e.target.value)} aria-label="Filtrar por quem executa">
            <option value="">Todos executam</option>
            <option value="eu">Só as minhas</option>
            {membros
              .filter((m) => m.uid !== uid)
              .map((m) => (
                <option key={m.uid} value={m.uid}>
                  {nomeDe(m.uid)} executa
                </option>
              ))}
          </select>
          <select className="input input-select" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} aria-label="Filtrar por categoria">
            <option value="">Todas as categorias</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="lista-tarefas">
        {lista.length === 0 && <p className="vazio">{vazio}</p>}
        {lista.map((t) => (
          <TaskCard key={t.id} tarefa={t} onAbrir={abrirTarefa} />
        ))}
      </div>
    </div>
  );
}
