// Tarefas.
//
//   gruposFamiliares/{g}/tarefas/{id} = {
//     titulo, descricao, categoriaId, planejadorId, executorId, pesoCognitivo (1-5),
//     status, dataPrazo (Timestamp; antigos podem ser texto), prazoComHora,
//     recorrente, frequencia ('diaria'|'semanal'|'mensal'), proximaGerada,
//     dataConclusao, criadoPor, createdAt }
//   .../tarefas/{id}/comentarios/{cid} = { autorId, texto, createdAt }          <- NOVO
//   .../tarefas/{id}/historico/{hid}   = { autorId, tipo, de?, para?, createdAt } <- NOVO (log)

import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  writeBatch,
  addDoc,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  STATUS_PENDENTE,
  STATUS_CONCLUIDA,
  sugerirExecutor,
  proximoPrazo,
} from '../lib/carga.js';

const tarefasRef = (g) => collection(db, 'gruposFamiliares', g, 'tarefas');
const tarefaRef = (g, id) => doc(db, 'gruposFamiliares', g, 'tarefas', id);
const sub = (g, id, nome) => collection(db, 'gruposFamiliares', g, 'tarefas', id, nome);

// serverTimestamps:'estimate' evita createdAt/dataConclusao = null enquanto a gravação ainda não voltou do servidor
const mapear = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));

export function escutarTarefas(grupoId, callback, onError) {
  return onSnapshot(query(tarefasRef(grupoId), orderBy('createdAt', 'desc')), (s) => callback(mapear(s)), onError);
}

/** Converte o formulário em documento. `dataPrazo` chega como Date ou null. */
function paraDocumento(d) {
  const recorrente = !!d.recorrente;
  return {
    titulo: d.titulo.trim(),
    descricao: (d.descricao || '').trim(),
    categoriaId: d.categoriaId || null,
    planejadorId: d.planejadorId,
    executorId: d.executorId,
    pesoCognitivo: Number(d.pesoCognitivo) || 1,
    recorrente,
    frequencia: recorrente ? d.frequencia || 'semanal' : null,
    dataPrazo: d.dataPrazo ? Timestamp.fromDate(d.dataPrazo) : null,
    prazoComHora: d.dataPrazo ? !!d.prazoComHora : false,
  };
}

export async function adicionarTarefa(grupoId, dados, uid) {
  const ref = doc(tarefasRef(grupoId));
  const batch = writeBatch(db);
  batch.set(ref, {
    ...paraDocumento(dados),
    status: STATUS_PENDENTE,
    dataConclusao: null,
    proximaGerada: false,
    criadoPor: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(sub(grupoId, ref.id, 'historico')), { autorId: uid, tipo: 'criada', createdAt: serverTimestamp() });
  await batch.commit();
  return ref.id;
}

export async function editarTarefa(grupoId, tarefaId, dados, uid) {
  const batch = writeBatch(db);
  batch.update(tarefaRef(grupoId, tarefaId), paraDocumento(dados));
  batch.set(doc(sub(grupoId, tarefaId, 'historico')), { autorId: uid, tipo: 'editada', createdAt: serverTimestamp() });
  await batch.commit();
}

/** Apaga a tarefa e também comentários e histórico (o Firestore não apaga subcoleções sozinho). */
export async function excluirTarefa(grupoId, tarefaId) {
  const [comentarios, historico] = await Promise.all([
    getDocs(sub(grupoId, tarefaId, 'comentarios')),
    getDocs(sub(grupoId, tarefaId, 'historico')),
  ]);
  const batch = writeBatch(db);
  comentarios.docs.forEach((d) => batch.delete(d.ref));
  historico.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(tarefaRef(grupoId, tarefaId));
  await batch.commit();
}

/**
 * Muda o status (sem ciclo: concluída só volta se alguém clicar em "Reabrir").
 * Ao CONCLUIR uma tarefa recorrente, já cria a próxima ocorrência com o
 * executor de menor carga (rodízio automático, RF09) — tudo numa gravação só.
 * Retorna { proxima } quando criou a próxima ocorrência.
 */
export async function mudarStatus({ grupoId, tarefa, novoStatus, uid, membros, tarefas }) {
  const agora = new Date();
  const batch = writeBatch(db);
  const concluindo = novoStatus === STATUS_CONCLUIDA;

  const gerarProxima = concluindo && tarefa.recorrente && !tarefa.proximaGerada;

  batch.update(tarefaRef(grupoId, tarefa.id), {
    status: novoStatus,
    dataConclusao: concluindo ? serverTimestamp() : null,
    ...(gerarProxima ? { proximaGerada: true } : {}),
  });
  batch.set(doc(sub(grupoId, tarefa.id, 'historico')), {
    autorId: uid,
    tipo: 'status',
    de: tarefa.status,
    para: novoStatus,
    createdAt: serverTimestamp(),
  });

  let proxima = null;
  if (gerarProxima) {
    const executorId = sugerirExecutor(membros, tarefas, tarefa, agora) || tarefa.executorId;
    const prazo = proximoPrazo(tarefa, agora, agora);
    const nova = doc(tarefasRef(grupoId));
    batch.set(nova, {
      titulo: tarefa.titulo,
      descricao: tarefa.descricao || '',
      categoriaId: tarefa.categoriaId || null,
      planejadorId: tarefa.planejadorId,
      executorId,
      pesoCognitivo: tarefa.pesoCognitivo || 1,
      recorrente: true,
      frequencia: tarefa.frequencia || 'semanal',
      status: STATUS_PENDENTE,
      dataPrazo: Timestamp.fromDate(prazo),
      prazoComHora: !!tarefa.prazoComHora,
      dataConclusao: null,
      proximaGerada: false,
      criadoPor: tarefa.criadoPor || uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(sub(grupoId, nova.id, 'historico')), {
      autorId: uid,
      tipo: 'rodizio',
      de: tarefa.executorId,
      para: executorId,
      createdAt: serverTimestamp(),
    });
    proxima = { executorId, prazo };
  }

  await batch.commit();
  return { proxima };
}

export function escutarComentarios(grupoId, tarefaId, callback, onError) {
  return onSnapshot(query(sub(grupoId, tarefaId, 'comentarios'), orderBy('createdAt', 'asc')), (s) => callback(mapear(s)), onError);
}

export const adicionarComentario = (grupoId, tarefaId, { autorId, texto }) =>
  addDoc(sub(grupoId, tarefaId, 'comentarios'), { autorId, texto: texto.trim(), createdAt: serverTimestamp() });

export function escutarHistorico(grupoId, tarefaId, callback, onError) {
  return onSnapshot(query(sub(grupoId, tarefaId, 'historico'), orderBy('createdAt', 'desc')), (s) => callback(mapear(s)), onError);
}
