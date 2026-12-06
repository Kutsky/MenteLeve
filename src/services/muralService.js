// Mural (RF08): avisos, notas e listas de compras com itens marcáveis.
//
//   gruposFamiliares/{g}/muralAvisos/{id} = {
//     autorId, conteudo, tipo ('Aviso'|'Lista de Compras'|'Nota'), dataPostagem,
//     itens?: [{ id, texto, feito }]   <- NOVO, só na lista de compras }
// Posts antigos (só texto em `conteudo`) continuam aparecendo normalmente.

import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  runTransaction,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

export const MAX_ITENS_LISTA = 200;
export const TIPOS_MURAL = ['Aviso', 'Lista de Compras', 'Nota'];

const muralRef = (g) => collection(db, 'gruposFamiliares', g, 'muralAvisos');
const postRef = (g, id) => doc(db, 'gruposFamiliares', g, 'muralAvisos', id);

export function escutarMural(grupoId, callback, onError) {
  const q = query(muralRef(grupoId), orderBy('dataPostagem', 'desc'));
  return onSnapshot(q, (s) => callback(s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))), onError);
}

export const novoId = () => Math.random().toString(36).slice(2, 10);

/** Cada linha do texto vira um item da lista. */
export function itensDeTexto(texto) {
  return texto
    .split('\n')
    .map((l) => l.replace(/^[-*•\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, MAX_ITENS_LISTA) // as regras do Firestore aceitam no máximo 200 itens
    .map((t) => ({ id: novoId(), texto: t.slice(0, 80), feito: false }));
}

export async function adicionarPostMural(grupoId, { autorId, conteudo, tipo }) {
  const tipoValido = TIPOS_MURAL.includes(tipo) ? tipo : 'Aviso';
  const base = { autorId, tipo: tipoValido, dataPostagem: serverTimestamp() };
  if (tipoValido === 'Lista de Compras') {
    await addDoc(muralRef(grupoId), { ...base, conteudo: '', itens: itensDeTexto(conteudo) });
  } else {
    await addDoc(muralRef(grupoId), { ...base, conteudo: conteudo.trim() });
  }
}

/**
 * Lê a lista ATUAL no servidor, aplica a mudança e grava, numa transação.
 * Antes o site regravava o array inteiro a partir do que a tela já tinha: se duas
 * pessoas marcassem itens ao mesmo tempo no mercado, uma marcação sumia.
 * Se o documento mudar no meio do caminho, o Firestore repete a função sozinho
 * (por isso `transformar` precisa ser pura e não pode gerar ids novos).
 */
async function alterarItens(grupoId, postId, transformar) {
  const ref = postRef(grupoId, postId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists() || !Array.isArray(snap.data().itens)) return; // post apagado por outra pessoa
    tx.update(ref, { itens: transformar(snap.data().itens) });
  });
}

export const alternarItem = (grupoId, postId, itemId) =>
  alterarItens(grupoId, postId, (itens) => itens.map((i) => (i.id === itemId ? { ...i, feito: !i.feito } : i)));

export const removerItem = (grupoId, postId, itemId) =>
  alterarItens(grupoId, postId, (itens) => itens.filter((i) => i.id !== itemId));

export function adicionarItem(grupoId, postId, texto) {
  const novo = { id: novoId(), texto: texto.trim(), feito: false }; // criado FORA da função repetível
  return alterarItens(grupoId, postId, (itens) => {
    if (itens.length >= MAX_ITENS_LISTA) throw new Error(`A lista chegou ao limite de ${MAX_ITENS_LISTA} itens.`);
    return [...itens, novo];
  });
}
export const excluirPostMural = (grupoId, postId) => deleteDoc(postRef(grupoId, postId));
