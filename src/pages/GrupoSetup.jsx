import { useEffect, useState } from 'react';
import { Users, KeyRound, LogOut, AlertCircle } from 'lucide-react';
import Campo from '../components/Campo.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { criarGrupo, entrarEmGrupoPorConvite } from '../services/grupoService.js';
import { sairDaConta, traduzirErro } from '../services/authService.js';
import { PAPEL_DEPENDENTE } from '../lib/carga.js';
import { conviteSalvo, limparConviteSalvo, consumirPendencia } from '../lib/convite.js';

/**
 * Tela "criar ou entrar em um grupo". Aparece para quem está logado mas sem
 * grupo: cadastro com convite errado, login com Google, ou pessoa removida.
 * No app antigo essa pessoa caía em abas vazias, sem saída (bug 1 do diagnóstico).
 */
export default function GrupoSetup() {
  const { uid, perfil, removidoDoGrupo } = useApp();
  const { toast } = useUi();
  const convite = conviteSalvo();
  const [modo, setModo] = useState(convite ? 'join' : 'new');
  const [nomeFamilia, setNomeFamilia] = useState(`Família ${(perfil?.nome || '').trim().split(' ')[0] || ''}`.trim());
  const [codigo, setCodigo] = useState(convite);
  const [trabalhando, setTrabalhando] = useState(false);
  const [erro, setErro] = useState('');

  async function executar(acao) {
    setTrabalhando(true);
    setErro('');
    try {
      let entrou = null;
      if (acao.modo === 'new') await criarGrupo({ uid, nomeFamilia: acao.nomeFamilia });
      else entrou = await entrarEmGrupoPorConvite({ uid, codigoConvite: acao.codigo });
      limparConviteSalvo();
      toast(
        acao.modo === 'new'
          ? 'Grupo criado! Convide a família pelo Perfil.'
          : `Você entrou no grupo como ${entrou?.papel === PAPEL_DEPENDENTE ? 'criança/dependente' : 'adulto'}!`
      );
    } catch (e) {
      setErro(e?.code ? traduzirErro(e) : e?.message || 'Não foi possível concluir.');
      if (acao.modo === 'join') {
        setModo('join');
        setCodigo(acao.codigo);
      }
      setTrabalhando(false);
    }
  }

  // Continua o cadastro: o que a pessoa escolheu no formulário (criar/entrar) roda aqui.
  useEffect(() => {
    const pendencia = consumirPendencia();
    if (pendencia && uid) executar(pendencia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  function enviar(e) {
    e.preventDefault();
    if (trabalhando) return;
    executar(modo === 'new' ? { modo, nomeFamilia } : { modo, codigo });
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={enviar}>
        <div className="auth-cab auth-cab-esq">
          <h1>Quase lá{perfil?.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}!</h1>
          <p>O MenteLeve funciona em família. Crie um grupo novo ou entre num que já existe.</p>
        </div>

        {removidoDoGrupo && (
          <div className="aviso aviso-info">
            <AlertCircle size={18} /> Você não faz mais parte do grupo anterior. Crie um novo ou entre com outro convite.
          </div>
        )}
        {erro && (
          <div className="aviso aviso-erro" role="alert">
            <AlertCircle size={18} /> {erro}
          </div>
        )}

        <div className="modos">
          <button type="button" className={`modo ${modo === 'new' ? 'on' : ''}`} onClick={() => setModo('new')}>
            <Users size={24} />
            <span>Criar novo<br />grupo familiar</span>
          </button>
          <button type="button" className={`modo ${modo === 'join' ? 'on' : ''}`} onClick={() => setModo('join')}>
            <KeyRound size={24} />
            <span>Tenho um<br />convite</span>
          </button>
        </div>

        {modo === 'new' ? (
          <Campo label="Nome do grupo" value={nomeFamilia} onChange={setNomeFamilia} maxLength={50} />
        ) : (
          <>
            <Campo label="Código de convite" value={codigo} onChange={(v) => setCodigo(v.toUpperCase())} autoCapitalize="characters" />
            <p className="card-desc">Seu papel (adulto ou criança) é definido pelo convite que você recebeu.</p>
          </>
        )}

        <button className="btn btn-accent btn-bloco" disabled={trabalhando || (modo === 'join' && !codigo.trim()) || (modo === 'new' && !nomeFamilia.trim())}>
          {trabalhando ? 'Um instante…' : modo === 'new' ? 'Criar grupo' : 'Entrar no grupo'}
        </button>

        <button type="button" className="btn-link" onClick={sairDaConta}>
          <LogOut size={14} /> Sair da conta
        </button>
      </form>
    </div>
  );
}
