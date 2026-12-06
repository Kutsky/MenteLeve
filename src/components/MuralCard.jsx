import { useState } from 'react';
import { Megaphone, ShoppingCart, StickyNote, Trash2, Plus, Check } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { alternarItem, removerItem, adicionarItem, excluirPostMural } from '../services/muralService.js';
import { traduzirErro } from '../services/authService.js';
import { toDate, formatarData, formatarHora } from '../lib/datas.js';

const CONFIG_TIPO = {
  Aviso: { Icone: Megaphone, cor: 'var(--accent)' },
  'Lista de Compras': { Icone: ShoppingCart, cor: '#2E7D9B' },
  Nota: { Icone: StickyNote, cor: '#D4A030' },
};

export default function MuralCard({ post }) {
  const { grupoId, uid, souAdmin, nomeDe } = useApp();
  const { toast, confirmar } = useUi();
  const [novoItem, setNovoItem] = useState('');
  const { Icone, cor } = CONFIG_TIPO[post.tipo] || CONFIG_TIPO.Aviso;
  const data = toDate(post.dataPostagem);
  const itens = post.itens || [];
  const ehLista = post.tipo === 'Lista de Compras' && Array.isArray(post.itens);
  const feitos = itens.filter((i) => i.feito).length;
  const podeApagar = post.autorId === uid || souAdmin;

  async function tentar(acao) {
    try {
      await acao();
    } catch (e) {
      toast(e?.code ? traduzirErro(e) : e?.message || traduzirErro(e), 'erro');
    }
  }

  const alternar = (id) => tentar(() => alternarItem(grupoId, post.id, id));
  const remover = (id) => tentar(() => removerItem(grupoId, post.id, id));

  function adicionar(e) {
    e.preventDefault();
    const t = novoItem.trim();
    if (!t) return;
    setNovoItem('');
    tentar(() => adicionarItem(grupoId, post.id, t));
  }

  async function apagar() {
    const ok = await confirmar({ titulo: 'Apagar do mural?', texto: 'Esse recado será removido para todo mundo.', confirmar: 'Apagar', perigo: true });
    if (!ok) return;
    try {
      await excluirPostMural(grupoId, post.id);
    } catch (e) {
      toast(traduzirErro(e), 'erro');
    }
  }

  return (
    <article className="mural-card">
      <div className="mural-icone" style={{ color: cor, background: `color-mix(in srgb, ${cor} 14%, transparent)` }}>
        <Icone size={18} />
      </div>
      <div className="mural-corpo">
        <div className="mural-cab">
          <b>{nomeDe(post.autorId)}</b>
          <span style={{ color: cor }}>{post.tipo}</span>
        </div>

        {post.conteudo && <p className="mural-texto">{post.conteudo}</p>}

        {ehLista && (
          <div className="lista-compras">
            {itens.length > 0 && (
              <div className="lista-progresso">
                {feitos}/{itens.length} no carrinho
              </div>
            )}
            <ul>
              {itens.map((i) => (
                <li key={i.id} className={i.feito ? 'feito' : ''}>
                  <button className={`caixa ${i.feito ? 'on' : ''}`} onClick={() => alternar(i.id)} aria-label={`${i.feito ? 'Desmarcar' : 'Marcar'} ${i.texto}`} aria-pressed={i.feito}>
                    {i.feito && <Check size={14} />}
                  </button>
                  <span>{i.texto}</span>
                  <button className="remover" onClick={() => remover(i.id)} aria-label={`Remover ${i.texto}`}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <form className="lista-add" onSubmit={adicionar}>
              <input className="input" value={novoItem} onChange={(e) => setNovoItem(e.target.value)} placeholder="Adicionar item…" maxLength={80} />
              <button className="icon-btn" disabled={!novoItem.trim()} aria-label="Adicionar item">
                <Plus size={18} />
              </button>
            </form>
          </div>
        )}

        <div className="mural-rodape">
          <small>{data ? `${formatarData(data).slice(0, 5)} ${formatarHora(data)}` : ''}</small>
          {podeApagar && (
            <button className="mural-apagar" onClick={apagar} aria-label="Apagar recado">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
