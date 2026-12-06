import { useEffect, useState } from 'react';
import { Copy, Link2, LogOut, Users, ShieldCheck, RefreshCw, Pencil, Check, X, Crown, UserMinus, DoorOpen } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { sairDaConta, atualizarNome, traduzirErro } from '../services/authService.js';
import {
  garantirConvites,
  escutarCodigosDoGrupo,
  regenerarCodigo,
  renomearGrupo,
  removerMembro,
  transferirAdmin,
  sairDoGrupo,
  alterarPapel,
  linkDeConvite,
} from '../services/grupoService.js';
import { PAPEL_ADULTO, PAPEL_DEPENDENTE } from '../lib/carga.js';

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

function EditarTexto({ valor, onSalvar, rotulo, podeEditar = true }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);

  async function salvar(e) {
    e.preventDefault();
    if (!texto.trim() || texto.trim() === valor) return setEditando(false);
    await onSalvar(texto.trim());
    setEditando(false);
  }

  if (!editando) {
    return (
      <span className="editavel">
        {valor}
        {podeEditar && (
          <button className="icon-btn icon-btn-mini" onClick={() => setEditando(true)} aria-label={`Editar ${rotulo}`}>
            <Pencil size={14} />
          </button>
        )}
      </span>
    );
  }
  return (
    <form className="editavel editavel-form" onSubmit={salvar}>
      <input className="input" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label={rotulo} maxLength={50} autoFocus />
      <button className="icon-btn icon-btn-mini" aria-label="Salvar">
        <Check size={16} />
      </button>
      <button type="button" className="icon-btn icon-btn-mini" onClick={() => setEditando(false)} aria-label="Cancelar">
        <X size={16} />
      </button>
    </form>
  );
}

export default function Perfil() {
  const { usuario, perfil, uid, grupo, grupoId, membros, souAdmin, papel, nomeDe } = useApp();
  const { toast, confirmar } = useUi();
  const [trabalhando, setTrabalhando] = useState(false);
  const [codigos, setCodigos] = useState(null); // { codigoAdulto, codigoDependente }
  const ehAdulto = papel !== PAPEL_DEPENDENTE;

  // Só adultos leem os códigos (as regras do Firestore impedem as crianças de lê-los).
  useEffect(() => {
    if (!grupoId || !ehAdulto) return undefined;
    return escutarCodigosDoGrupo(grupoId, setCodigos, () => setCodigos(null));
  }, [grupoId, ehAdulto]);

  // Migração/reparo: cria os dois códigos em grupos antigos (ou recria convites que sumiram).
  useEffect(() => {
    if (grupo && souAdmin) garantirConvites(grupo, uid).catch(() => {});
  }, [grupo, souAdmin, uid]);

  async function executar(fn, sucesso) {
    setTrabalhando(true);
    try {
      await fn();
      if (sucesso) toast(sucesso);
    } catch (e) {
      toast(traduzirErro(e), 'erro');
    } finally {
      setTrabalhando(false);
    }
  }

  async function copiarCodigo(codigo) {
    toast((await copiar(codigo)) ? 'Código copiado!' : 'Não consegui copiar. Selecione o código e copie.', 'ok');
  }

  async function copiarLink(codigo) {
    toast((await copiar(linkDeConvite(codigo))) ? 'Link de convite copiado!' : 'Não consegui copiar o link.', 'ok');
  }

  async function novoCodigo(papelDoCodigo) {
    const ok = await confirmar({
      titulo: 'Gerar novo código?',
      texto: 'O código atual (e o link de convite) deixam de funcionar. Quem já está no grupo continua normalmente.',
      confirmar: 'Gerar novo código',
    });
    if (ok) executar(() => regenerarCodigo({ grupoId, papel: papelDoCodigo, codigos, adminUid: uid }), 'Novo código gerado.');
  }

  async function remover(m) {
    const ok = await confirmar({
      titulo: `Remover ${m.nome || 'esta pessoa'}?`,
      texto: 'Ela perde o acesso ao grupo e os dois códigos de convite serão trocados (os atuais, e seus links, deixam de funcionar). As tarefas dela continuam no grupo.',
      confirmar: 'Remover',
      perigo: true,
    });
    if (ok) executar(
        () => removerMembro({ grupoId, uid: m.uid, codigos, adminUid: uid }),
        'Pessoa removida. Novos códigos de convite foram gerados.'
      );
  }

  async function tornarAdmin(m) {
    const ok = await confirmar({
      titulo: `Passar a administração para ${m.nome}?`,
      texto: 'Você continua no grupo, mas deixa de poder gerar código, remover pessoas e renomear o grupo.',
      confirmar: 'Passar administração',
    });
    if (ok) executar(() => transferirAdmin(grupoId, m.uid), 'Administração transferida.');
  }

  async function sair() {
    const outros = membros.filter((m) => m.uid !== uid);
    if (souAdmin && outros.length > 0) {
      toast('Passe a administração para outra pessoa antes de sair do grupo.', 'erro');
      return;
    }
    const ok = await confirmar({
      titulo: 'Sair do grupo?',
      texto: 'Você volta para a tela de criar ou entrar em um grupo. Suas tarefas continuam com o grupo.',
      confirmar: 'Sair do grupo',
      perigo: true,
    });
    if (ok) executar(() => sairDoGrupo({ grupoId, uid, codigos, ultimaPessoa: souAdmin && outros.length === 0 }));
  }

  async function sairConta() {
    const ok = await confirmar({ titulo: 'Sair da conta?', texto: 'Você precisará entrar de novo para acessar o MenteLeve.', confirmar: 'Sair' });
    if (ok) sairDaConta();
  }

  return (
    <div className="pagina pagina-perfil">
      <header className="perfil-topo">
        <span className="avatar-grande">{(perfil?.nome || '?').charAt(0).toUpperCase()}</span>
        <h1>
          <EditarTexto
            valor={perfil?.nome || 'Usuário'}
            rotulo="nome"
            onSalvar={(nome) => executar(() => atualizarNome(usuario, nome), 'Nome atualizado.')}
          />
        </h1>
        <p>{usuario?.email}</p>
        <div className="badges">
          <span className="badge">{papel}</span>
          {souAdmin && (
            <span className="badge badge-admin">
              <ShieldCheck size={12} /> Administrador(a)
            </span>
          )}
        </div>
      </header>

      <div className="perfil-grade">
        <section className="card">
          <h2 className="card-titulo">
            <Users size={18} />
            <EditarTexto
              valor={grupo?.nomeFamilia || 'Seu grupo familiar'}
              rotulo="nome do grupo"
              podeEditar={souAdmin}
              onSalvar={(nome) => executar(() => renomearGrupo(grupoId, nome), 'Grupo renomeado.')}
            />
          </h2>
          <p className="card-desc">
            {membros.length} {membros.length === 1 ? 'pessoa' : 'pessoas'} no grupo.
            {ehAdulto
              ? ' Cada código define o papel de quem entra: use o de adultos para adultos e o de crianças para crianças e dependentes.'
              : ' Peça a um adulto do grupo para convidar mais alguém.'}
          </p>

          {ehAdulto &&
            [
              { rotulo: 'Convite para adultos', codigo: codigos?.codigoAdulto, papelDoCodigo: PAPEL_ADULTO },
              { rotulo: 'Convite para crianças / dependentes', codigo: codigos?.codigoDependente, papelDoCodigo: PAPEL_DEPENDENTE },
            ].map(({ rotulo, codigo, papelDoCodigo }) => (
              <div key={papelDoCodigo} className="bloco-convite">
                <p className="rotulo-solto">{rotulo}</p>
                <div className="codigo-box">
                  <span className="codigo" aria-label={rotulo}>{codigo || '------'}</span>
                  <button className="icon-btn" onClick={() => copiarCodigo(codigo)} disabled={!codigo} aria-label={`Copiar código: ${rotulo}`}>
                    <Copy size={18} />
                  </button>
                </div>
                <div className="linha-botoes">
                  <button className="btn btn-ghost" onClick={() => copiarLink(codigo)} disabled={!codigo}>
                    <Link2 size={16} /> Copiar link
                  </button>
                  {souAdmin && (
                    <button className="btn btn-ghost" onClick={() => novoCodigo(papelDoCodigo)} disabled={trabalhando || !codigos}>
                      <RefreshCw size={16} /> Novo código
                    </button>
                  )}
                </div>
              </div>
            ))}
        </section>

        <section className="card">
          <h2 className="card-titulo">Membros</h2>
          <ul className="membros">
            {membros.map((m) => {
              const ehEu = m.uid === uid;
              const ehAdm = m.uid === grupo?.adminId;
              return (
                <li key={m.uid}>
                  <span className="avatar-mini">{(m.nome || '?').charAt(0).toUpperCase()}</span>
                  <div className="membro-info">
                    <b>
                      {ehEu ? `${m.nome || 'Você'} (você)` : m.nome || 'Alguém'} {ehAdm && <Crown size={14} className="coroa" aria-label="Administrador" />}
                    </b>
                    {souAdmin && !ehEu ? (
                      <select
                        className="input input-select input-mini"
                        value={m.papelPadrao}
                        aria-label={`Papel de ${nomeDe(m.uid)}`}
                        onChange={(e) => executar(() => alterarPapel(grupoId, m.uid, e.target.value), 'Papel atualizado.')}
                      >
                        <option value={PAPEL_ADULTO}>{PAPEL_ADULTO}</option>
                        <option value={PAPEL_DEPENDENTE}>{PAPEL_DEPENDENTE}</option>
                      </select>
                    ) : (
                      <small>{m.papelPadrao}</small>
                    )}
                  </div>
                  {souAdmin && !ehEu && (
                    <div className="membro-acoes">
                      <button className="icon-btn icon-btn-mini" onClick={() => tornarAdmin(m)} aria-label={`Tornar ${nomeDe(m.uid)} administrador`} title="Passar administração">
                        <Crown size={16} />
                      </button>
                      <button className="icon-btn icon-btn-mini icon-btn-perigo" onClick={() => remover(m)} aria-label={`Remover ${nomeDe(m.uid)}`} title="Remover do grupo">
                        <UserMinus size={16} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="perfil-saidas">
        <button className="btn btn-contorno" onClick={sair} disabled={trabalhando}>
          <DoorOpen size={18} /> Sair do grupo
        </button>
        <button className="btn btn-contorno" onClick={sairConta}>
          <LogOut size={18} /> Sair da conta
        </button>
      </div>
    </div>
  );
}
