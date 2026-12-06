import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import MuralCard from '../components/MuralCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { escutarMural, adicionarPostMural, TIPOS_MURAL } from '../services/muralService.js';
import { traduzirErro } from '../services/authService.js';

export default function Mural() {
  const { grupoId, uid } = useApp();
  const { toast } = useUi();
  const [posts, setPosts] = useState([]);
  const [conteudo, setConteudo] = useState('');
  const [tipo, setTipo] = useState('Aviso');
  const [enviando, setEnviando] = useState(false);
  const ehLista = tipo === 'Lista de Compras';

  useEffect(() => {
    if (!grupoId) return undefined;
    return escutarMural(grupoId, setPosts, () => toast('Não foi possível carregar o mural agora.', 'erro'));
  }, [grupoId, toast]);

  async function enviar(e) {
    e.preventDefault();
    if (!conteudo.trim() || enviando) return;
    setEnviando(true);
    try {
      await adicionarPostMural(grupoId, { autorId: uid, conteudo, tipo });
      setConteudo('');
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina pagina-mural">
      <header className="pagina-cab">
        <div>
          <h1>Mural da Família</h1>
          <p>Avisos, listas de compras e notas em um só lugar</p>
        </div>
      </header>

      <form className="composer" onSubmit={enviar}>
        <div className="chips" role="group" aria-label="Tipo de recado">
          {TIPOS_MURAL.map((t) => (
            <button type="button" key={t} className={`chip ${tipo === t ? 'on on-primary' : ''}`} onClick={() => setTipo(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="composer-linha">
          <textarea
            className="input"
            rows={ehLista ? 3 : 2}
            maxLength={5000}
            value={conteudo}
            onChange={(e) => setConteudo(e.target.value)}
            placeholder={ehLista ? 'Um item por linha: arroz, leite, café…' : 'Escreva um recado…'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) enviar(e);
            }}
          />
          <button className="icon-btn icon-btn-accent icon-btn-grande" disabled={!conteudo.trim() || enviando} aria-label="Publicar">
            <Send size={20} />
          </button>
        </div>
        {ehLista && <small className="dica">Cada linha vira um item que a família pode marcar no mercado.</small>}
      </form>

      <div className="lista-tarefas">
        {posts.length === 0 && <p className="vazio">Ainda não há nada no mural. Que tal começar?</p>}
        {posts.map((p) => (
          <MuralCard key={p.id} post={p} />
        ))}
      </div>
    </div>
  );
}
