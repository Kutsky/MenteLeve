import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import Campo from '../components/Campo.jsx';
import { GoogleIcone } from '../components/Icones.jsx';
import { useUi } from '../context/UiContext.jsx';
import { entrarComEmailSenha, entrarComGoogle, enviarEmailRecuperarSenha, traduzirErro } from '../services/authService.js';
import { modoDemo } from '../firebase.js';
import { conviteSalvo } from '../lib/convite.js';

const CONTAS_DEMO = [
  { nome: 'Ana (admin)', email: 'ana@demo.com' },
  { nome: 'Bruno', email: 'bruno@demo.com' },
  { nome: 'Duda (dependente)', email: 'duda@demo.com' },
];

export default function Login() {
  const { toast } = useUi();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const temConvite = !!conviteSalvo();

  async function entrar(e, dados) {
    e?.preventDefault();
    const em = (dados?.email ?? email).trim();
    const se = dados?.senha ?? senha;
    if (!em || !se) return toast('Preencha e-mail e senha para continuar.', 'erro');
    setCarregando(true);
    try {
      await entrarComEmailSenha({ email: em, senha: se });
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
      setCarregando(false);
    }
  }

  async function google() {
    setCarregando(true);
    try {
      await entrarComGoogle();
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
      setCarregando(false);
    }
  }

  async function esqueci() {
    if (!email.trim()) return toast('Digite seu e-mail para receber o link de redefinição de senha.', 'erro');
    try {
      await enviarEmailRecuperarSenha(email.trim());
      toast('Enviamos um link de redefinição de senha para o seu e-mail.');
    } catch (erro) {
      toast(traduzirErro(erro), 'erro');
    }
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={entrar}>
        <div className="auth-cab">
          <div className="auth-icone">
            <Leaf size={32} />
          </div>
          <h1>Bem-vindo de volta</h1>
          <p>Continue organizando sua mente e sua casa.</p>
          {temConvite && <p className="auth-aviso">Você recebeu um convite! Entre ou crie sua conta para participar do grupo.</p>}
        </div>

        <Campo label="E-mail" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Campo label="Senha" type="password" value={senha} onChange={setSenha} autoComplete="current-password" />

        <button type="button" className="btn-link btn-link-direita" onClick={esqueci}>
          Esqueci minha senha
        </button>

        <button className="btn btn-accent btn-bloco" disabled={carregando}>
          {carregando ? 'Entrando…' : 'Entrar'}
        </button>

        <div className="divisor">
          <span>Ou continue com</span>
        </div>

        <button type="button" className="btn btn-branco btn-bloco" onClick={google} disabled={carregando}>
          <GoogleIcone /> Google
        </button>

        <p className="auth-rodape">
          Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
        </p>

        {modoDemo && (
          <div className="demo-box">
            <b>Modo demo</b> — dados só neste navegador. Senha: <code>123456</code>
            <div className="chips">
              {CONTAS_DEMO.map((c) => (
                <button type="button" key={c.email} className="chip" onClick={() => entrar(null, { email: c.email, senha: '123456' })}>
                  {c.nome}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
