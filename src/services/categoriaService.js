// Coleção global `categorias` (espelha categorias.cor_hex do Memorial do BD).
// As 6 categorias de exemplo do RF05 são semeadas na primeira execução.
//
// Os IDs são FIXOS de propósito: as regras do Firestore só aceitam criar
// exatamente estes 6 documentos (com estes valores). Assim, ninguém consegue
// poluir a lista de categorias de todos os grupos, e dois cadastros ao mesmo
// tempo não duplicam as categorias (o segundo setDoc simplesmente é recusado).
// ATENÇÃO: se mudar nomes/cores aqui, mude também em firestore.rules.

import { collection, getDocs, setDoc, doc, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export const CATEGORIAS_PADRAO = [
  { id: 'alimentacao', nome: 'Alimentação', corHex: '#D07030' },
  { id: 'limpeza', nome: 'Limpeza', corHex: '#2E7D9B' },
  { id: 'filhos', nome: 'Filhos', corHex: '#D0391B' },
  { id: 'financas', nome: 'Finanças', corHex: '#3A7A6A' },
  { id: 'manutencao', nome: 'Manutenção', corHex: '#7A5C2E' },
  { id: 'saude', nome: 'Saúde', corHex: '#B44F7E' },
];

export async function garantirCategoriasPadrao() {
  const snap = await getDocs(collection(db, 'categorias'));
  if (!snap.empty) return;
  // allSettled: se outra pessoa semeou ao mesmo tempo, a recusa é esperada e inofensiva.
  await Promise.allSettled(
    CATEGORIAS_PADRAO.map(({ id, nome, corHex }) => setDoc(doc(db, 'categorias', id), { nome, corHex }))
  );
}

export function escutarCategorias(callback, onError) {
  const q = query(collection(db, 'categorias'), orderBy('nome'));
  return onSnapshot(q, (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}
