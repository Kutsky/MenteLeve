import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import Modal from '../components/Modal.jsx';

const UiCtx = createContext(null);

/** Toasts e diálogo de confirmação, usados por todas as telas. */
export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmacao, setConfirmacao] = useState(null);
  const idRef = useRef(0);

  const toast = useCallback((texto, tipo = 'ok', duracao = 4200) => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, texto, tipo }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), duracao);
  }, []);

  const confirmar = useCallback(
    (opcoes) =>
      new Promise((resolve) => {
        setConfirmacao({ ...opcoes, resolve });
      }),
    []
  );

  function responder(valor) {
    confirmacao?.resolve(valor);
    setConfirmacao(null);
  }

  const value = useMemo(() => ({ toast, confirmar }), [toast, confirmar]);

  return (
    <UiCtx.Provider value={value}>
      {children}

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tipo}`}>
            {t.tipo === 'erro' ? <AlertCircle size={18} /> : t.tipo === 'info' ? <Info size={18} /> : <CheckCircle2 size={18} />}
            <span>{t.texto}</span>
          </div>
        ))}
      </div>

      <Modal aberto={!!confirmacao} onFechar={() => responder(false)} titulo={confirmacao?.titulo} pequeno>
        <p className="confirm-texto">{confirmacao?.texto}</p>
        <div className="confirm-acoes">
          <button className="btn btn-ghost" onClick={() => responder(false)}>
            Cancelar
          </button>
          <button className={`btn ${confirmacao?.perigo ? 'btn-perigo' : 'btn-accent'}`} onClick={() => responder(true)}>
            {confirmacao?.confirmar || 'Confirmar'}
          </button>
        </div>
      </Modal>
    </UiCtx.Provider>
  );
}

export function useUi() {
  const ctx = useContext(UiCtx);
  if (!ctx) throw new Error('useUi precisa estar dentro de <UiProvider>');
  return ctx;
}
