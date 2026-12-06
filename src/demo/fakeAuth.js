// Substitui "firebase/auth" no modo demo: contas guardadas no navegador
// (localStorage) e sessão por aba (sessionStorage) — dá para abrir duas abas
// com pessoas diferentes e ver o tempo real funcionando.

import { USUARIOS_DEMO, SENHA_DEMO } from './seed.js';

const CHAVE_USUARIOS = 'menteleve_demo_usuarios_v1';
const CHAVE_SESSAO = 'menteleve_demo_sessao_v1';

function lerUsuarios() {
  try {
    const bruto = localStorage.getItem(CHAVE_USUARIOS);
    if (bruto) return JSON.parse(bruto);
  } catch {
    // recria abaixo
  }
  const base = Object.fromEntries(USUARIOS_DEMO.map((u) => [u.email, { ...u, senha: SENHA_DEMO }]));
  gravarUsuarios(base);
  return base;
}

function gravarUsuarios(u) {
  try {
    localStorage.setItem(CHAVE_USUARIOS, JSON.stringify(u));
  } catch {
    // sem persistência
  }
}

const erro = (code) => Object.assign(new Error(code), { code });
const ouvintes = new Set();
const auth = { currentUser: null };

function paraUser(reg) {
  return reg ? { uid: reg.uid, email: reg.email, displayName: reg.nome } : null;
}

function definirSessao(reg) {
  auth.currentUser = paraUser(reg);
  try {
    if (reg) sessionStorage.setItem(CHAVE_SESSAO, reg.email);
    else sessionStorage.removeItem(CHAVE_SESSAO);
  } catch {
    // tudo bem
  }
  ouvintes.forEach((cb) => cb(auth.currentUser));
}

// restaura a sessão da aba
try {
  const email = sessionStorage.getItem(CHAVE_SESSAO);
  if (email) auth.currentUser = paraUser(lerUsuarios()[email]);
} catch {
  // sem sessão
}

export const getAuth = () => auth;

export function onAuthStateChanged(_auth, cb) {
  ouvintes.add(cb);
  setTimeout(() => cb(auth.currentUser), 0);
  return () => ouvintes.delete(cb);
}

export async function createUserWithEmailAndPassword(_auth, email, senha) {
  const usuarios = lerUsuarios();
  const chave = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(chave)) throw erro('auth/invalid-email');
  if (usuarios[chave]) throw erro('auth/email-already-in-use');
  if (senha.length < 6) throw erro('auth/weak-password');
  const reg = { uid: `u_${Math.random().toString(36).slice(2, 10)}`, nome: '', email: chave, senha };
  usuarios[chave] = reg;
  gravarUsuarios(usuarios);
  definirSessao(reg);
  return { user: paraUser(reg) };
}

export async function signInWithEmailAndPassword(_auth, email, senha) {
  const reg = lerUsuarios()[email.trim().toLowerCase()];
  if (!reg || reg.senha !== senha) throw erro('auth/invalid-credential');
  definirSessao(reg);
  return { user: paraUser(reg) };
}

export class GoogleAuthProvider {}

export async function signInWithPopup() {
  const usuarios = lerUsuarios();
  const email = 'pessoa.google@demo.com';
  if (!usuarios[email]) {
    usuarios[email] = { uid: 'demo-google', nome: 'Pessoa Google', email, senha: Math.random().toString(36) };
    gravarUsuarios(usuarios);
  }
  definirSessao(usuarios[email]);
  return { user: paraUser(usuarios[email]) };
}

export async function signOut() {
  definirSessao(null);
}

export async function sendPasswordResetEmail() {}

export async function updateProfile(user, { displayName }) {
  const usuarios = lerUsuarios();
  if (usuarios[user.email]) usuarios[user.email].nome = displayName;
  gravarUsuarios(usuarios);
  user.displayName = displayName;
}
