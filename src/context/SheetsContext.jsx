import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import TaskSheet from '../components/TaskSheet.jsx';
import TaskDetail from '../components/TaskDetail.jsx';

const SheetsCtx = createContext(null);

/** Abre o formulário de tarefa (nova/edição) e o detalhe de qualquer tela. */
export function SheetsProvider({ children }) {
  const [form, setForm] = useState({ aberto: false, tarefa: null });
  const [detalheId, setDetalheId] = useState(null);

  const novaTarefa = useCallback(() => setForm({ aberto: true, tarefa: null }), []);
  const editarTarefa = useCallback((tarefa) => setForm({ aberto: true, tarefa }), []);
  const abrirTarefa = useCallback((id) => setDetalheId(id), []);
  const fecharDetalhe = useCallback(() => setDetalheId(null), []);
  const fecharForm = useCallback(() => setForm((f) => ({ ...f, aberto: false })), []);

  const value = useMemo(() => ({ novaTarefa, editarTarefa, abrirTarefa }), [novaTarefa, editarTarefa, abrirTarefa]);

  return (
    <SheetsCtx.Provider value={value}>
      {children}
      <TaskDetail
        tarefaId={detalheId}
        onFechar={fecharDetalhe}
        onEditar={(t) => {
          setDetalheId(null);
          editarTarefa(t);
        }}
      />
      <TaskSheet aberto={form.aberto} tarefa={form.tarefa} onFechar={fecharForm} />
    </SheetsCtx.Provider>
  );
}

export function useSheets() {
  const ctx = useContext(SheetsCtx);
  if (!ctx) throw new Error('useSheets precisa estar dentro de <SheetsProvider>');
  return ctx;
}
