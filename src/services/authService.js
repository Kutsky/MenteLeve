// Autenticação. Igual ao app: a senha só existe no Firebase Auth; aqui
// guardamos o perfil público em usuarios/{uid}.

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';

// Enquanto o cadastro por e-mail está gravando o perfil, o contexto não deve
// criar um perfil "em branco" por conta própria.
let cadastroEmAndamento = false;
export const cadastroEstaEmAndamento = () => cadastroEmAndamento;

export async function registrarUsuario({ nome, email, senha }) {
  cadastroEmAndamento = true;
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, senha);
    await updateProfile(user, { displayName: nome });
    await setDoc(doc(db, 'usuarios', user.uid), {
      nome,
      email,
      grupoId: null,
      papelPadrao: null,
      createdAt: serverTimestamp(),
    });
    return user;
  } finally {
    cadastroEmAndamento = false;
  }
}

export async function entrarComEmailSenha({ email, senha }) {
  const { user } = await signInWithEmailAndPassword(auth, email, senha);
  return user;
}

/** Login com Google (popup). O perfil é criado depois, por garantirPerfil. */
export async function entrarComGoogle() {
  const provider = new GoogleAuthProvider();
  const { user } = await signInWithPopup(auth, provider);
  return user;
}

/** Cria usuarios/{uid} se ainda não existir (ex.: primeiro login com Google). */
export async function garantirPerfil(user) {
  const ref = doc(db, 'usuarios', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  await setDoc(ref, {
    nome: user.displayName || (user.email ? user.email.split('@')[0] : 'Usuário'),
    email: user.email || '',
    grupoId: null,
    papelPadrao: null,
    createdAt: serverTimestamp(),
  });
}

export async function atualizarNome(user, nome) {
  await updateProfile(user, { displayName: nome });
  await updateDoc(doc(db, 'usuarios', user.uid), { nome });
}

export const sairDaConta = () => signOut(auth);
export const enviarEmailRecuperarSenha = (email) => sendPasswordResetEmail(auth, email);

export function traduzirErro(error) {
  const codigo = error?.code || '';
  const mapa = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/user-disabled': 'Esta conta foi desativada.',
    'auth/user-not-found': 'Não encontramos uma conta com esse e-mail.',
    'auth/wrong-password': 'Senha incorreta.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Já existe uma conta com esse e-mail.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/network-request-failed': 'Falha de conexão. Verifique sua internet.',
    'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
    'auth/popup-closed-by-user': 'Login cancelado.',
    'auth/cancelled-popup-request': 'Login cancelado.',
    'auth/popup-blocked': 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.',
    'auth/operation-not-allowed': 'Esse método de login não está ativado no Firebase.',
    'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase (Authentication → Configurações → Domínios).',
    'permission-denied': 'Sem permissão. Confira as regras do Firestore.',
  };
  return mapa[codigo] || error?.message || 'Algo deu errado. Tente novamente.';
}
