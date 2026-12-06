// Testes das regras do Firestore (firestore.rules) contra o EMULADOR.
// Rodar:  npm run test:rules   (precisa de Java; o emulador é baixado na 1ª vez)
// Não roda dentro de `npm test` de propósito: aquele é rápido e não precisa de emulador.
//
// Regra de ouro destes testes: toda recusa (assertFails) tem um "gêmeo" que PASSA
// (assertSucceeds) mudando só o que importa. Assim sabemos que a recusa é pelo motivo
// certo e não porque o teste está quebrado.

import { before, after, beforeEach, describe, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, serverTimestamp } from 'firebase/firestore';

let env;
const G = 'g1'; // grupo no formato novo (config/convites)
const GL = 'g-legado'; // grupo antigo: código no próprio documento do grupo
const ADULTO = 'Adulto';
const DEP = 'Criança/Dependente';
const ctx = (uid) => env.authenticatedContext(uid).firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-menteleve',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(async () => env?.cleanup());

// Cenário base:
//  g1: admin ana; membros ana e bia (adultos), duda (dependente); convites ADU234 (Adulto) e DEP234 (Dependente).
//  g-legado: admin ana; convite OLD234 SEM `papel` (como os criados antes desta versão).
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'gruposFamiliares', G), { nomeFamilia: 'Silva', adminId: 'ana' });
    await setDoc(doc(db, 'gruposFamiliares', G, 'config', 'convites'), { codigoAdulto: 'ADU234', codigoDependente: 'DEP234' });
    for (const [uid, papel] of [['ana', ADULTO], ['bia', ADULTO], ['duda', DEP]]) {
      await setDoc(doc(db, 'gruposFamiliares', G, 'membros', uid), { papelPadrao: papel });
      await setDoc(doc(db, 'usuarios', uid), { nome: uid, grupoId: G, papelPadrao: papel });
    }
    await setDoc(doc(db, 'convites', 'ADU234'), { grupoId: G, adminId: 'ana', papel: ADULTO });
    await setDoc(doc(db, 'convites', 'DEP234'), { grupoId: G, adminId: 'ana', papel: DEP });
    await setDoc(doc(db, 'gruposFamiliares', G, 'tarefas', 't1'), { titulo: 'x', executorId: 'duda', status: 'Pendente', recorrente: false });
    await setDoc(doc(db, 'usuarios', 'zeca'), { nome: 'zeca', grupoId: null, papelPadrao: null });

    await setDoc(doc(db, 'gruposFamiliares', GL), { nomeFamilia: 'Antiga', codigoConvite: 'OLD234', adminId: 'ana' });
    await setDoc(doc(db, 'gruposFamiliares', GL, 'membros', 'ana'), { papelPadrao: ADULTO });
    await setDoc(doc(db, 'convites', 'OLD234'), { grupoId: GL, adminId: 'ana' });
  });
});

describe('categorias', () => {
  const dados = { nome: 'Limpeza', corHex: '#2E7D9B' };
  test('cria uma categoria padrão com id e valores exatos', () =>
    assertSucceeds(setDoc(doc(ctx('zeca'), 'categorias', 'limpeza'), dados)));
  test('recusa id inventado', () => assertFails(setDoc(doc(ctx('zeca'), 'categorias', 'qualquer'), dados)));
  test('recusa id certo com valores alterados', () =>
    assertFails(setDoc(doc(ctx('zeca'), 'categorias', 'limpeza'), { ...dados, nome: 'Hackeada' })));
  test('recusa sem login', () => assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'categorias', 'limpeza'), dados)));
});

describe('remover membro + trocar os dois códigos (batch)', () => {
  function lote(db, uid) {
    const b = writeBatch(db);
    b.delete(doc(db, 'gruposFamiliares', G, 'membros', 'duda'));
    b.delete(doc(db, 'convites', 'ADU234'));
    b.delete(doc(db, 'convites', 'DEP234'));
    b.set(doc(db, 'convites', 'NOVOADU'), { grupoId: G, adminId: uid, papel: ADULTO, createdAt: serverTimestamp() });
    b.set(doc(db, 'convites', 'NOVODEP'), { grupoId: G, adminId: uid, papel: DEP, createdAt: serverTimestamp() });
    b.set(doc(db, 'gruposFamiliares', G, 'config', 'convites'), { codigoAdulto: 'NOVOADU', codigoDependente: 'NOVODEP' });
    return b.commit();
  }
  test('admin consegue; a pessoa removida perde o acesso e os códigos antigos morreram', async () => {
    await assertSucceeds(lote(ctx('ana'), 'ana'));
    await assertFails(getDoc(doc(ctx('duda'), 'gruposFamiliares', G, 'tarefas', 't1')));
    await env.withSecurityRulesDisabled(async (c) => {
      for (const antigo of ['ADU234', 'DEP234']) {
        if ((await getDoc(doc(c.firestore(), 'convites', antigo))).exists()) throw new Error(`convite ${antigo} deveria ter sido apagado`);
      }
    });
  });
  test('quem não é admin não consegue', () => assertFails(lote(ctx('bia'), 'bia')));
});

describe('grupo: campos e passagem de administração', () => {
  const ref = (db, g = G) => doc(db, 'gruposFamiliares', g);
  test('admin passa a administração para um membro', () => assertSucceeds(updateDoc(ref(ctx('ana')), { adminId: 'bia' })));
  test('admin NÃO passa para quem não é membro', () => assertFails(updateDoc(ref(ctx('ana')), { adminId: 'zeca' })));
  test('admin NÃO mexe em campos fora da lista', () => assertFails(updateDoc(ref(ctx('ana')), { createdAt: 1 })));
  test('membro comum NÃO altera o grupo', () => assertFails(updateDoc(ref(ctx('bia')), { nomeFamilia: 'Outra' })));
  test('admin renomeia', () => assertSucceeds(updateDoc(ref(ctx('ana')), { nomeFamilia: 'Família Silva' })));
  test('papel inválido é recusado; válido é aceito', async () => {
    const m = doc(ctx('ana'), 'gruposFamiliares', G, 'membros', 'bia');
    await assertFails(updateDoc(m, { papelPadrao: 'Chefe' }));
    await assertSucceeds(updateDoc(m, { papelPadrao: DEP }));
  });
  describe('campo legado codigoConvite', () => {
    test('admin pode APAGAR o campo (migração)', () => assertSucceeds(updateDoc(ref(ctx('ana'), GL), { codigoConvite: deleteField() })));
    test('admin NÃO pode regravar o campo com outro valor', () => assertFails(updateDoc(ref(ctx('ana'), GL), { codigoConvite: 'NOVO999' })));
    test('admin renomeia mantendo o campo como está', () => assertSucceeds(updateDoc(ref(ctx('ana'), GL), { nomeFamilia: 'Antiga 2' })));
  });
});

describe('convites (documentos em /convites)', () => {
  const novo = (papel) => ({ grupoId: G, adminId: 'ana', ...(papel ? { papel } : {}), createdAt: serverTimestamp() });
  test('admin cria convite com papel válido', () => assertSucceeds(setDoc(doc(ctx('ana'), 'convites', 'NOVO111'), novo(DEP))));
  test('convite SEM papel é recusado', () => assertFails(setDoc(doc(ctx('ana'), 'convites', 'NOVO222'), novo(null))));
  test('convite com papel inventado é recusado', () => assertFails(setDoc(doc(ctx('ana'), 'convites', 'NOVO333'), novo('Chefe'))));
  test('membro comum não cria convite para o grupo', () =>
    assertFails(setDoc(doc(ctx('bia'), 'convites', 'NOVO444'), { grupoId: G, adminId: 'bia', papel: ADULTO, createdAt: serverTimestamp() })));
  test('apagar convite que não existe não derruba o admin', () => assertSucceeds(deleteDoc(doc(ctx('ana'), 'convites', 'NAOEXISTE'))));
  test('não-admin não apaga convite existente', () => assertFails(deleteDoc(doc(ctx('bia'), 'convites', 'ADU234'))));
  test('última pessoa sai e os dois convites somem (batch)', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await deleteDoc(doc(db, 'gruposFamiliares', G, 'membros', 'bia'));
      await deleteDoc(doc(db, 'gruposFamiliares', G, 'membros', 'duda'));
    });
    const db = ctx('ana');
    const b = writeBatch(db);
    b.delete(doc(db, 'gruposFamiliares', G, 'membros', 'ana'));
    b.update(doc(db, 'usuarios', 'ana'), { grupoId: null, papelPadrao: null });
    b.delete(doc(db, 'convites', 'ADU234'));
    b.delete(doc(db, 'convites', 'DEP234'));
    await assertSucceeds(b.commit());
  });
});

describe('entrar por convite: o PAPEL vem do convite', () => {
  function entrar(uid, codigo, papel, grupo = G) {
    const db = ctx(uid);
    const b = writeBatch(db);
    b.set(doc(db, 'gruposFamiliares', grupo, 'membros', uid), { papelPadrao: papel, entrouEm: serverTimestamp(), codigo });
    b.update(doc(db, 'usuarios', uid), { grupoId: grupo, papelPadrao: papel });
    return b.commit();
  }
  test('código de adulto entra como Adulto', () => assertSucceeds(entrar('zeca', 'ADU234', ADULTO)));
  test('código de adulto NÃO entra como Dependente', () => assertFails(entrar('zeca', 'ADU234', DEP)));
  test('código de dependente entra como Dependente', () => assertSucceeds(entrar('zeca', 'DEP234', DEP)));
  test('código de dependente NÃO entra como Adulto (a criança não vira adulta)', () => assertFails(entrar('zeca', 'DEP234', ADULTO)));
  test('código inexistente não entra', () => assertFails(entrar('zeca', 'ZZZZZZ', ADULTO)));
  test('código de OUTRO grupo não serve para este', () => assertFails(entrar('zeca', 'OLD234', ADULTO, G)));
  test('convite antigo (sem papel) entra como Adulto', () => assertSucceeds(entrar('zeca', 'OLD234', ADULTO, GL)));
  test('convite antigo (sem papel) NÃO entra como Dependente', () => assertFails(entrar('zeca', 'OLD234', DEP, GL)));
});

describe('config/convites (os códigos): só adultos leem, só o admin grava', () => {
  const cfg = (db, g = G) => doc(db, 'gruposFamiliares', g, 'config', 'convites');
  test('adulto (não-admin) lê', () => assertSucceeds(getDoc(cfg(ctx('bia')))));
  test('admin lê', () => assertSucceeds(getDoc(cfg(ctx('ana')))));
  test('DEPENDENTE não lê (senão leria o código de adulto)', () => assertFails(getDoc(cfg(ctx('duda')))));
  test('quem é de fora não lê', () => assertFails(getDoc(cfg(ctx('zeca')))));
  test('admin atualiza os códigos', () => assertSucceeds(setDoc(cfg(ctx('ana')), { codigoAdulto: 'AAA111', codigoDependente: 'BBB222' })));
  test('adulto não-admin NÃO atualiza', () => assertFails(setDoc(cfg(ctx('bia')), { codigoAdulto: 'AAA111', codigoDependente: 'BBB222' })));
  test('campo extra é recusado', () => assertFails(setDoc(cfg(ctx('ana')), { codigoAdulto: 'AAA111', codigoDependente: 'BBB222', extra: 1 })));
  test('admin cria a config de um grupo antigo (migração)', () =>
    assertSucceeds(setDoc(cfg(ctx('ana'), GL), { codigoAdulto: 'AAA111', codigoDependente: 'BBB222' })));
  test('quem não é admin NÃO cria config de um grupo antigo', () =>
    assertFails(setDoc(cfg(ctx('zeca'), GL), { codigoAdulto: 'AAA111', codigoDependente: 'BBB222' })));
});

// Documento de tarefa novo, completo e válido (o mesmo formato que o site grava).
const tarefaNova = (extra = {}) => ({
  titulo: 'Lavar a louça', descricao: '', categoriaId: null, planejadorId: 'ana', executorId: 'bia',
  pesoCognitivo: 2, recorrente: false, frequencia: null, dataPrazo: null, prazoComHora: false,
  status: 'Pendente', dataConclusao: null, proximaGerada: false, criadoPor: 'ana', createdAt: serverTimestamp(),
  ...extra,
});
const tarefaRef = (db, id) => doc(db, 'gruposFamiliares', G, 'tarefas', id);

describe('acesso a dados do grupo', () => {
  test('de fora não lê tarefas', () => assertFails(getDoc(tarefaRef(ctx('zeca'), 't1'))));
  test('membro lê tarefas', () => assertSucceeds(getDoc(tarefaRef(ctx('bia'), 't1'))));
  test('adulto cria tarefa', () => assertSucceeds(setDoc(tarefaRef(ctx('bia'), 't2'), tarefaNova())));
  test('dependente não cria tarefa comum', () => assertFails(setDoc(tarefaRef(ctx('duda'), 't2'), tarefaNova())));
  test('dependente cria a próxima ocorrência de tarefa recorrente (rodízio)', () =>
    assertSucceeds(setDoc(tarefaRef(ctx('duda'), 't3'), tarefaNova({ recorrente: true, frequencia: 'semanal' }))));
  test('dependente conclui a tarefa que executa', () =>
    assertSucceeds(updateDoc(tarefaRef(ctx('duda'), 't1'), { status: 'Concluída', dataConclusao: serverTimestamp() })));
  test('dependente não conclui tarefa de outra pessoa', async () => {
    await env.withSecurityRulesDisabled((c) => updateDoc(tarefaRef(c.firestore(), 't1'), { executorId: 'bia' }));
    await assertFails(updateDoc(tarefaRef(ctx('duda'), 't1'), { status: 'Concluída' }));
  });
});

describe('validação de dados: tarefas', () => {
  const cria = (extra) => setDoc(tarefaRef(ctx('ana'), 'nova'), tarefaNova(extra));
  test('tarefa válida passa (gêmeo das recusas abaixo)', () => assertSucceeds(cria()));
  test('título vazio é recusado', () => assertFails(cria({ titulo: '' })));
  test('título gigante é recusado', () => assertFails(cria({ titulo: 'x'.repeat(201) })));
  test('descrição gigante é recusada', () => assertFails(cria({ descricao: 'x'.repeat(2001) })));
  test('peso fora de 1–5 é recusado', async () => {
    await assertFails(cria({ pesoCognitivo: 9 }));
    await assertFails(cria({ pesoCognitivo: 0 }));
  });
  test('status inventado é recusado', () => assertFails(cria({ status: 'Feito' })));
  test('campo extra é recusado', () => assertFails(cria({ lixo: 'x' })));
  test('createdAt forjado é recusado', () => assertFails(cria({ createdAt: new Date('2020-01-01') })));
  test('edição: título válido passa, vazio é recusado', async () => {
    await assertSucceeds(updateDoc(tarefaRef(ctx('ana'), 't1'), { titulo: 'Novo título' }));
    await assertFails(updateDoc(tarefaRef(ctx('ana'), 't1'), { titulo: '' }));
  });
  test('tarefa ANTIGA (prazo em texto) continua editável: só valida o que mudou', async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(tarefaRef(c.firestore(), 'antiga'), { titulo: 'Antiga', executorId: 'bia', status: 'Pendente', dataPrazo: '25/12/2025' }));
    await assertSucceeds(updateDoc(tarefaRef(ctx('ana'), 'antiga'), { status: 'Em Andamento' }));
  });
});

describe('validação de dados: comentários e histórico', () => {
  const com = (db, extra = {}) => doc(db, 'gruposFamiliares', G, 'tarefas', 't1', 'comentarios', `c${Math.random()}`);
  const dadosCom = (extra = {}) => ({ autorId: 'bia', texto: 'Feito!', createdAt: serverTimestamp(), ...extra });
  test('comentário válido passa', () => assertSucceeds(setDoc(com(ctx('bia')), dadosCom())));
  test('comentário vazio é recusado', () => assertFails(setDoc(com(ctx('bia')), dadosCom({ texto: '' }))));
  test('comentário gigante é recusado', () => assertFails(setDoc(com(ctx('bia')), dadosCom({ texto: 'x'.repeat(1001) }))));
  test('comentário com data forjada é recusado', () => assertFails(setDoc(com(ctx('bia')), dadosCom({ createdAt: new Date('2020-01-01') }))));
  test('comentário em nome de outra pessoa é recusado', () => assertFails(setDoc(com(ctx('bia')), dadosCom({ autorId: 'ana' }))));

  const his = (db) => doc(db, 'gruposFamiliares', G, 'tarefas', 't1', 'historico', `h${Math.random()}`);
  const dadosHis = (extra = {}) => ({ autorId: 'bia', tipo: 'status', de: 'Pendente', para: 'Concluída', createdAt: serverTimestamp(), ...extra });
  test('histórico válido passa', () => assertSucceeds(setDoc(his(ctx('bia')), dadosHis())));
  test('histórico com tipo inventado é recusado', () => assertFails(setDoc(his(ctx('bia')), dadosHis({ tipo: 'hackeado' }))));
  test('histórico com data forjada é recusado', () => assertFails(setDoc(his(ctx('bia')), dadosHis({ createdAt: new Date('2020-01-01') }))));
  test('histórico com campo extra é recusado', () => assertFails(setDoc(his(ctx('bia')), dadosHis({ extra: 1 }))));
  test('histórico em nome de outra pessoa é recusado', () => assertFails(setDoc(his(ctx('bia')), dadosHis({ autorId: 'ana' }))));
});

describe('validação de dados: mural', () => {
  const post = (db, id = 'p1') => doc(db, 'gruposFamiliares', G, 'muralAvisos', id);
  const dados = (extra = {}) => ({ autorId: 'bia', tipo: 'Aviso', conteudo: 'Reunião às 19h', dataPostagem: serverTimestamp(), ...extra });
  const itens = (n) => Array.from({ length: n }, (_, i) => ({ id: `i${i}`, texto: 'item', feito: false }));
  test('aviso válido passa', () => assertSucceeds(setDoc(post(ctx('bia')), dados())));
  test('tipo inventado é recusado', () => assertFails(setDoc(post(ctx('bia')), dados({ tipo: 'Golpe' }))));
  test('conteúdo gigante é recusado', () => assertFails(setDoc(post(ctx('bia')), dados({ conteudo: 'x'.repeat(5001) }))));
  test('data forjada é recusada', () => assertFails(setDoc(post(ctx('bia')), dados({ dataPostagem: new Date('2020-01-01') }))));
  test('lista com 200 itens passa; com 201 é recusada', async () => {
    await assertSucceeds(setDoc(post(ctx('bia'), 'l200'), dados({ tipo: 'Lista de Compras', conteudo: '', itens: itens(200) })));
    await assertFails(setDoc(post(ctx('bia'), 'l201'), dados({ tipo: 'Lista de Compras', conteudo: '', itens: itens(201) })));
  });
  test('qualquer membro marca itens de uma LISTA, mas não mexe em itens de um aviso', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(post(db, 'lista'), dados({ tipo: 'Lista de Compras', conteudo: '', itens: itens(2) }));
      await setDoc(post(db, 'aviso'), dados());
    });
    await assertSucceeds(updateDoc(post(ctx('duda'), 'lista'), { itens: itens(2).map((i) => ({ ...i, feito: true })) }));
    await assertFails(updateDoc(post(ctx('duda'), 'aviso'), { itens: itens(1) }));
  });
});

describe('validação de dados: perfil (usuarios) e grupo', () => {
  const perfil = (extra = {}) => ({ nome: 'Nova Pessoa', email: 'n@x.com', grupoId: null, papelPadrao: null, createdAt: serverTimestamp(), ...extra });
  test('cria o próprio perfil', () => assertSucceeds(setDoc(doc(ctx('nova'), 'usuarios', 'nova'), perfil())));
  test('perfil com campo extra é recusado', () => assertFails(setDoc(doc(ctx('nova'), 'usuarios', 'nova'), perfil({ admin: true }))));
  test('perfil de OUTRA pessoa é recusado', () => assertFails(setDoc(doc(ctx('nova'), 'usuarios', 'outra'), perfil())));
  test('nome vazio é recusado', () => assertFails(setDoc(doc(ctx('nova'), 'usuarios', 'nova'), perfil({ nome: '' }))));
  test('atualiza o próprio nome; nome gigante e troca de e-mail são recusados', async () => {
    await assertSucceeds(updateDoc(doc(ctx('zeca'), 'usuarios', 'zeca'), { nome: 'Zeca Silva' }));
    await assertFails(updateDoc(doc(ctx('zeca'), 'usuarios', 'zeca'), { nome: 'x'.repeat(121) }));
    await assertFails(updateDoc(doc(ctx('zeca'), 'usuarios', 'zeca'), { email: 'outro@x.com' }));
  });

  const grupoNovo = (extra = {}) => ({ nomeFamilia: 'Nova', adminId: 'zeca', createdAt: serverTimestamp(), ...extra });
  const refGrupo = (db) => doc(db, 'gruposFamiliares', 'novo');
  test('cria grupo válido', () => assertSucceeds(setDoc(refGrupo(ctx('zeca')), grupoNovo())));
  test('grupo com nome gigante é recusado', () => assertFails(setDoc(refGrupo(ctx('zeca')), grupoNovo({ nomeFamilia: 'x'.repeat(51) }))));
  test('grupo NÃO nasce com o campo legado codigoConvite (vazaria para as crianças)', () =>
    assertFails(setDoc(refGrupo(ctx('zeca')), grupoNovo({ codigoConvite: 'ABC123' }))));
  test('não cria grupo em nome de outra pessoa', () => assertFails(setDoc(refGrupo(ctx('zeca')), grupoNovo({ adminId: 'ana' }))));
});

describe('entrar por convite: código malformado', () => {
  test('código com barra (tentativa de mexer no caminho) é recusado; o normal passa', async () => {
    const db = ctx('zeca');
    const tenta = (codigo) => {
      const b = writeBatch(db);
      b.set(doc(db, 'gruposFamiliares', G, 'membros', 'zeca'), { papelPadrao: ADULTO, entrouEm: serverTimestamp(), codigo });
      return b.commit();
    };
    await assertFails(tenta('ADU234/../DEP234'));
    await assertSucceeds(tenta('ADU234'));
  });
});
