import { useEffect } from 'react';
import { X } from 'lucide-react';

/** Bottom sheet no celular, janela centralizada no notebook. */
export default function Modal({ aberto, onFechar, titulo, subtitulo, children, rodape, pequeno = false, semCabecalho = false }) {
  useEffect(() => {
    if (!aberto) return undefined;
    const aoTeclar = (e) => e.key === 'Escape' && onFechar?.();
    document.addEventListener('keydown', aoTeclar);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = anterior;
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onFechar?.()}>
      <div className={`modal ${pequeno ? 'modal-sm' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-handle" />
        {!semCabecalho && (
          <header className="modal-header">
            <div>
              <h2>{titulo}</h2>
              {subtitulo && <p>{subtitulo}</p>}
            </div>
            <button className="icon-btn" onClick={onFechar} aria-label="Fechar">
              <X size={20} />
            </button>
          </header>
        )}
        <div className="modal-body">{children}</div>
        {rodape && <footer className="modal-footer">{rodape}</footer>}
      </div>
    </div>
  );
}
