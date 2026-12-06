// Grupos familiares.
//
//   gruposFamiliares/{grupoId}                  = { nomeFamilia, adminId, createdAt }
//   gruposFamiliares/{grupoId}/membros/{uid}    = { papelPadrao, entrouEm, codigo? }
//   gruposFamiliares/{grupoId}/config/convites  = { codigoAdulto, codigoDependente }   <- só adultos leem
//   convites/{codigo}                           = { grupoId, adminId, papel, createdAt }
//
// Por que dois códigos: o PAPEL de quem entra vem do convite, não de uma escolha
// da própria pessoa (senão uma criança escolheria "Adulto"). Os códigos ficam em
// `config/convites` — e não no documento do grupo — porque o documento do grupo é
// lido por todos os membros, inclusive crianças. A coleção `convites` permite
// entrar sem ler todos os grupos. Toda gravação que mexe em mais de um documento
// usa writeBatch (tudo ou nada).
//
// Campo LEGADO: grupos antigos têm `codigoConvite` no documento do grupo. A
// migração (garantirConvites) troca esse código e apaga o campo.

import { doc, collection, getDoc, onSnapshot, writeBatch, updateDoc, deleteField, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { PAPEL_ADULTO, PAPEL_DEPENDENTE } from '../lib/carga.js';

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem O/0/I/1

export function gerarCodigoConvite() {
  const bytes = new Uint32Array(8); // 8 caracteres: 32^8 ≈ 1,1 trilhão de combinações
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join('');
}

/** Gera um código que não esteja na lista (evita dois convites com o mesmo código no mesmo batch). */
function gerarCodigoDiferenteDe(usados = []) {
  let codigo = gerarCodigoConvite();
  while (usados.includes(codigo)) codigo = gerarCodigoConvite();
  return codigo;
}

export function normalizarCodigo(texto) {
  return (texto || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function linkDeConvite(codigo) {
  return `${window.location.origin}/?convite=${codigo}`;
}

const refConfig = (grupoId) => doc(db, 'gruposFamiliares', grupoId, 'config', 'convites');
const refConvite = (codigo) => doc(db, 'convites', codigo);

function dadosDoConvite({ grupoId, adminUid, papel }) {
  return { grupoId, adminId: adminUid, papel, createdAt: serverTimestamp() };
}

/** Cria o grupo; quem cria vira admin e Adulto. Tudo numa única gravação atômica. */
export async function criarGrupo({ uid, nomeFamilia }) {
  const grupoRef = doc(collection(db, 'gruposFamiliares'));
  const codigoAdulto = gerarCodigoConvite();
  const codigoDependente = gerarCodigoDiferenteDe([codigoAdulto]);
  const batch = writeBatch(db);

  batch.set(grupoRef, {
    nomeFamilia: nomeFamilia?.trim() || 'Minha família',
    adminId: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'gruposFamiliares', grupoRef.id, 'membros', uid), {
    papelPadrao: PAPEL_ADULTO,
    entrouEm: serverTimestamp(),
  });
  batch.set(refConvite(codigoAdulto), dadosDoConvite({ grupoId: grupoRef.id, adminUid: uid, papel: PAPEL_ADULTO }));
  batch.set(refConvite(codigoDependente), dadosDoConvite({ grupoId: grupoRef.id, adminUid: uid, papel: PAPEL_DEPENDENTE }));
  batch.set(refConfig(grupoRef.id), { codigoAdulto, codigoDependente });
  batch.update(doc(db, 'usuarios', uid), { grupoId: grupoRef.id, papelPadrao: PAPEL_ADULTO });
  await batch.commit();
  return { grupoId: grupoRef.id };
}

/** Descobre grupo e papel de um código. Convites antigos (sem `papel`) valem como Adulto. */
async function acharConvite(codigo) {
  const snap = await getDoc(refConvite(codigo));
  if (!snap.exists()) return null;
  const { grupoId, papel } = snap.data();
  return { grupoId, papel: papel === PAPEL_DEPENDENTE ? PAPEL_DEPENDENTE : PAPEL_ADULTO };
}

/** Entrar por código. O papel NÃO é escolhido por quem entra: vem do convite. */
export async function entrarEmGrupoPorConvite({ uid, codigoConvite }) {
  const codigo = normalizarCodigo(codigoConvite);
  if (codigo.length < 4) throw new Error('Digite o código de convite.');

  const convite = await acharConvite(codigo);
  if (!convite) {
    throw new Error(
      'Código de convite não encontrado. Confira com quem te convidou (se o grupo é antigo, peça para a pessoa administradora abrir o Perfil uma vez).'
    );
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'gruposFamiliares', convite.grupoId, 'membros', uid), {
    papelPadrao: convite.papel,
    entrouEm: serverTimestamp(),
    codigo,
  });
  batch.update(doc(db, 'usuarios', uid), { grupoId: convite.grupoId, papelPadrao: convite.papel });
  await batch.commit();
  return { grupoId: convite.grupoId, papel: convite.papel };
}

/** Acompanha os dois códigos do grupo (só adultos têm permissão; para os demais dá erro/null). */
export function escutarCodigosDoGrupo(grupoId, callback, onError) {
  return onSnapshot(refConfig(grupoId), (snap) => callback(snap.exists() ? snap.data() : null), onError);
}

const emAndamento = new Set(); // evita duas migrações simultâneas (duas abas, efeito repetido)

/**
 * Só o administrador roda isto (Perfil). Garante que o grupo tenha os dois códigos:
 *  - grupo antigo/sem `config/convites`: cria os dois códigos, apaga o código antigo
 *    (ele estava no documento do grupo, visível a crianças) e remove o campo legado;
 *  - grupo já migrado: recria o documento de `convites` de algum código que tenha sumido.
 */
export async function garantirConvites(grupo, uid) {
  if (!grupo?.id || grupo.adminId !== uid || emAndamento.has(grupo.id)) return;
  emAndamento.add(grupo.id);
  try {
    const config = await getDoc(refConfig(grupo.id));
    const batch = writeBatch(db);
    let alterou = false;

    if (!config.exists()) {
      const codigoAdulto = gerarCodigoConvite();
      const codigoDependente = gerarCodigoDiferenteDe([codigoAdulto]);
      if (grupo.codigoConvite) batch.delete(refConvite(grupo.codigoConvite));
      batch.set(refConvite(codigoAdulto), dadosDoConvite({ grupoId: grupo.id, adminUid: uid, papel: PAPEL_ADULTO }));
      batch.set(refConvite(codigoDependente), dadosDoConvite({ grupoId: grupo.id, adminUid: uid, papel: PAPEL_DEPENDENTE }));
      batch.set(refConfig(grupo.id), { codigoAdulto, codigoDependente });
      if (grupo.codigoConvite !== undefined) batch.update(doc(db, 'gruposFamiliares', grupo.id), { codigoConvite: deleteField() });
      alterou = true;
    } else {
      const { codigoAdulto, codigoDependente } = config.data();
      for (const [codigo, papel] of [[codigoAdulto, PAPEL_ADULTO], [codigoDependente, PAPEL_DEPENDENTE]]) {
        if (!(await getDoc(refConvite(codigo))).exists()) {
          batch.set(refConvite(codigo), dadosDoConvite({ grupoId: grupo.id, adminUid: uid, papel }));
          alterou = true;
        }
      }
    }
    if (alterou) await batch.commit();
  } finally {
    emAndamento.delete(grupo.id);
  }
}

/**
 * Acrescenta ao batch a troca de UM código (apaga o antigo, cria o novo com o papel).
 * Só mexe em `convites`; quem chama grava o `config/convites` UMA vez com os códigos novos.
 */
function prepararTrocaDeCodigo(batch, { grupoId, codigoAntigo, adminUid, papel, usados = [] }) {
  const novo = gerarCodigoDiferenteDe(usados);
  if (codigoAntigo) batch.delete(refConvite(codigoAntigo));
  batch.set(refConvite(novo), dadosDoConvite({ grupoId, adminUid, papel }));
  return novo;
}

/** Troca o código de um papel ('Adulto' ou 'Criança/Dependente'): o antigo deixa de funcionar. */
export async function regenerarCodigo({ grupoId, papel, codigos, adminUid }) {
  const ehDependente = papel === PAPEL_DEPENDENTE;
  const codigoAntigo = ehDependente ? codigos?.codigoDependente : codigos?.codigoAdulto;
  const outro = ehDependente ? codigos?.codigoAdulto : codigos?.codigoDependente;
  const batch = writeBatch(db);
  const novo = prepararTrocaDeCodigo(batch, { grupoId, codigoAntigo, adminUid, papel, usados: [outro].filter(Boolean) });
  batch.set(refConfig(grupoId), {
    codigoAdulto: ehDependente ? codigos.codigoAdulto : novo,
    codigoDependente: ehDependente ? novo : codigos.codigoDependente,
  });
  await batch.commit();
  return novo;
}

export const renomearGrupo = (grupoId, nomeFamilia) =>
  updateDoc(doc(db, 'gruposFamiliares', grupoId), { nomeFamilia: nomeFamilia.trim() });

export const transferirAdmin = (grupoId, novoAdminUid) =>
  updateDoc(doc(db, 'gruposFamiliares', grupoId), { adminId: novoAdminUid });

/**
 * O próprio usuário sai do grupo.
 * Se ele é a última pessoa (e administra o grupo), os convites também são apagados:
 * senão os códigos continuariam valendo e um desconhecido que os tivesse entraria
 * num grupo com todo o histórico da família.
 */
export async function sairDoGrupo({ grupoId, uid, codigos, ultimaPessoa = false }) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'gruposFamiliares', grupoId, 'membros', uid));
  batch.update(doc(db, 'usuarios', uid), { grupoId: null, papelPadrao: null });
  if (ultimaPessoa) {
    [codigos?.codigoAdulto, codigos?.codigoDependente].filter(Boolean).forEach((c) => batch.delete(refConvite(c)));
  }
  await batch.commit();
}

/**
 * O admin remove outra pessoa. Apaga o vínculo (membros/{uid}) E troca os DOIS
 * códigos, na mesma gravação: sem isso, quem foi removido entraria de novo com o
 * mesmo código. Os links de convite que estavam em circulação deixam de funcionar.
 */
export async function removerMembro({ grupoId, uid, codigos, adminUid }) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'gruposFamiliares', grupoId, 'membros', uid));
  const codigoAdulto = prepararTrocaDeCodigo(batch, { grupoId, codigoAntigo: codigos?.codigoAdulto, adminUid, papel: PAPEL_ADULTO });
  const codigoDependente = prepararTrocaDeCodigo(batch, {
    grupoId,
    codigoAntigo: codigos?.codigoDependente,
    adminUid,
    papel: PAPEL_DEPENDENTE,
    usados: [codigoAdulto],
  });
  batch.set(refConfig(grupoId), { codigoAdulto, codigoDependente });
  await batch.commit();
}

export const alterarPapel = (grupoId, uid, papelPadrao) =>
  updateDoc(doc(db, 'gruposFamiliares', grupoId, 'membros', uid), { papelPadrao });
