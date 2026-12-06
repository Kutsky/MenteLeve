import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Users, KeyRound } from 'lucide-react';
import Campo from '../components/Campo.jsx';
import { useUi } from '../context/UiContext.jsx';
import { registrarUsuario, traduzirErro } from '../services/authService.js';
import { conviteSalvo, guardarPendencia } from '../lib/convite.js';

export default function Signup() {
  const { toast } = useUi();
  const convite = conviteSalvo();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [modo, setModo] = useState(convite ? 'join' : null); // 'new' | 'join'
  const [codigo, setCodigo] = useState(convite);
  const [carregando, setCarregando] = useState(false);

  const podeEnviar = nome.trim() && email.trim() && senha.length >= 6 && modo && (modo === 'new' || codigo.trim().length > 0);

  async function enviar(e) {
    e.preventDefault();
    if (!podeEnviar || carregando) return;
    setCarregando(true);
    try {
      // O grupo é criado/associado logo depois, pela tela de grupo (ver lib/convite.js).
      guardarPendencia(
        modo === 'new'
          ? { modo: 'new', nomeFamilia: `Família ${nome.trim().split(' ')[0]}` }
          : { modo: 'join', codigo }
      );
      await registrarUsuario({ nome: nome.trim(), email: email.trim(), senha });
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
      setCarregando(false);
    }
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={enviar}>
        <Link to="/entrar" className="voltar" aria-label="Voltar para o login">
          <ArrowLeft size={20} />
        </Link>

        <div className="auth-cab auth-cab-esq">
          <h1>Criar conta</h1>
          <p>Comece a dividir o peso da rotina.</p>
        </div>

        <Campo label="Nome completo" value={nome} onChange={setNome} autoComplete="name" maxLength={100} />
        <Campo label="E-mail" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Campo label="Senha (mínimo 6 caracteres)" type="password" value={senha} onChange={setSenha} autoComplete="new-password" />

        <p className="rotulo-solto">Como você vai usar o MenteLeve?</p>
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

        {modo === 'join' && (
          <>
            <Campo label="Código de convite" value={codigo} onChange={(v) => setCodigo(v.toUpperCase())} autoCapitalize="characters" />
            <p className="card-desc">Seu papel (adulto ou criança) é definido pelo convite que você recebeu.</p>
          </>
        )}

        <button className="btn btn-accent btn-bloco" disabled={!podeEnviar || carregando}>
          {carregando ? 'Criando conta…' : 'Finalizar cadastro'}
        </button>
      </form>
    </div>
  );
}
