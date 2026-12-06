import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularCarga,
  sugerirExecutor,
  proximoPrazo,
  agruparAgenda,
  tarefaAtrasada,
  permissoes,
  insightDeEquilibrio,
  STATUS_CONCLUIDA,
  STATUS_PENDENTE,
  PAPEL_DEPENDENTE,
  PAPEL_ADULTO,
} from '../src/lib/carga.js';
import { toDate, combinarDataHora, textoPrazo } from '../src/lib/datas.js';

const membros = [
  { uid: 'a', nome: 'Ana', papelPadrao: PAPEL_ADULTO },
  { uid: 'b', nome: 'Bruno', papelPadrao: PAPEL_ADULTO },
  { uid: 'c', nome: 'Duda', papelPadrao: PAPEL_DEPENDENTE },
];
const AGORA = new Date(2026, 9, 15, 12, 0, 0);
const diasAtras = (n) => new Date(AGORA.getTime() - n * 86400000);
const t = (extra) => ({ status: STATUS_PENDENTE, pesoCognitivo: 1, planejadorId: 'a', executorId: 'a', createdAt: diasAtras(1), ...extra });

test('carga: soma pelo peso cognitivo, separando planejamento e execução', () => {
  const r = calcularCarga(membros, [t({ pesoCognitivo: 3, executorId: 'b' }), t({ pesoCognitivo: 1, executorId: 'a' })], { agora: AGORA });
  const a = r.linhas.find((l) => l.uid === 'a');
  const b = r.linhas.find((l) => l.uid === 'b');
  assert.equal(a.planejamento, 4);
  assert.equal(a.pctPlanejamento, 100);
  assert.equal(b.execucao, 3);
  assert.equal(b.pctExecucao, 75);
  assert.equal(a.pctExecucao, 25);
});

test('carga: sem tarefas devolve 0% (sem dividir por zero)', () => {
  const r = calcularCarga(membros, [], { agora: AGORA });
  assert.ok(r.linhas.every((l) => l.pctPlanejamento === 0 && l.pctExecucao === 0));
});

test('carga: período de 7 dias ignora concluídas antigas, mas mantém as ativas', () => {
  const antigaConcluida = t({ status: STATUS_CONCLUIDA, createdAt: diasAtras(20), dataConclusao: diasAtras(15), pesoCognitivo: 5 });
  const antigaAtiva = t({ createdAt: diasAtras(40), pesoCognitivo: 2 });
  const recenteConcluida = t({ status: STATUS_CONCLUIDA, createdAt: diasAtras(3), dataConclusao: diasAtras(1), pesoCognitivo: 1 });
  const semana = calcularCarga(membros, [antigaConcluida, antigaAtiva, recenteConcluida], { periodo: 'semana', agora: AGORA });
  assert.equal(semana.totalPlanejamento, 3);
  const tudo = calcularCarga(membros, [antigaConcluida, antigaAtiva, recenteConcluida], { periodo: 'tudo', agora: AGORA });
  assert.equal(tudo.totalPlanejamento, 8);
  const ativas = calcularCarga(membros, [antigaConcluida, antigaAtiva, recenteConcluida], { periodo: 'tudo', apenasAtivas: true, agora: AGORA });
  assert.equal(ativas.totalPlanejamento, 2);
});

test('rodízio: escolhe o adulto com MENOR carga de execução (não o "primeiro diferente")', () => {
  const tarefas = [
    t({ executorId: 'a', pesoCognitivo: 5 }),
    t({ executorId: 'b', pesoCognitivo: 1 }),
    t({ executorId: 'c', pesoCognitivo: 1 }),
  ];
  assert.equal(sugerirExecutor(membros, tarefas, { executorId: 'a' }, AGORA), 'b');
});

test('rodízio: dependente fica de fora quando há adultos', () => {
  const tarefas = [t({ executorId: 'a', pesoCognitivo: 5 }), t({ executorId: 'b', pesoCognitivo: 5 })];
  const r = sugerirExecutor(membros, tarefas, { executorId: 'a' }, AGORA);
  assert.notEqual(r, 'c');
});

test('rodízio: no empate evita repetir o último executor', () => {
  assert.equal(sugerirExecutor(membros, [], { executorId: 'a' }, AGORA), 'b');
  assert.equal(sugerirExecutor(membros, [], { executorId: 'b' }, AGORA), 'a');
});

test('rodízio: conta concluídas dos últimos 30 dias, não as antigas', () => {
  const tarefas = [
    t({ executorId: 'a', status: STATUS_CONCLUIDA, dataConclusao: diasAtras(5), pesoCognitivo: 3 }),
    t({ executorId: 'b', status: STATUS_CONCLUIDA, dataConclusao: diasAtras(90), pesoCognitivo: 9 }),
  ];
  assert.equal(sugerirExecutor(membros, tarefas, { executorId: 'x' }, AGORA), 'b');
});

test('rodízio: com uma pessoa só, ela mesma executa', () => {
  assert.equal(sugerirExecutor([membros[0]], [], { executorId: 'a' }, AGORA), 'a');
});

test('próximo prazo: respeita a frequência e sempre cai no futuro', () => {
  const base = new Date(2026, 9, 10, 9, 0);
  assert.equal(proximoPrazo({ frequencia: 'diaria', dataPrazo: base }, AGORA, AGORA).getDate(), 16);
  const semanal = proximoPrazo({ frequencia: 'semanal', dataPrazo: base }, AGORA, AGORA);
  assert.equal(semanal.getDate(), 17);
  const mensal = proximoPrazo({ frequencia: 'mensal', dataPrazo: new Date(2026, 0, 31, 9, 0) }, AGORA, AGORA);
  assert.ok(mensal.getTime() > AGORA.getTime());
  assert.equal(proximoPrazo({ frequencia: 'semanal' }, AGORA, AGORA).getDate(), 22);
});

test('datas: lê prazo antigo em texto "dd/mm/aaaa" e Timestamp-like', () => {
  const d = toDate('09/10/2026');
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 9);
  assert.equal(d.getDate(), 9);
  assert.equal(toDate({ toDate: () => new Date(2026, 0, 1) }).getFullYear(), 2026);
  assert.equal(toDate('lixo'), null);
  assert.equal(toDate(null), null);
});

test('datas: prazo sem hora vale até o fim do dia; com hora usa a hora', () => {
  assert.equal(combinarDataHora('2026-10-15', '').data.getHours(), 23);
  assert.equal(combinarDataHora('2026-10-15', '').comHora, false);
  const c = combinarDataHora('2026-10-15', '18:30');
  assert.equal(c.data.getHours(), 18);
  assert.equal(c.data.getMinutes(), 30);
  assert.equal(c.comHora, true);
  assert.equal(combinarDataHora('', '10:00').data, null);
});

test('texto do prazo: Hoje / Amanhã / data, com hora só se informada', () => {
  assert.equal(textoPrazo({ dataPrazo: new Date(2026, 9, 15, 18, 0), prazoComHora: true }, AGORA), 'Hoje · 18:00');
  assert.equal(textoPrazo({ dataPrazo: new Date(2026, 9, 16, 23, 59), prazoComHora: false }, AGORA), 'Amanhã');
  assert.equal(textoPrazo({}, AGORA), '');
});

test('atrasada: sem hora só atrasa no dia seguinte; com hora atrasa passando da hora', () => {
  assert.equal(tarefaAtrasada(t({ dataPrazo: new Date(2026, 9, 15, 23, 59), prazoComHora: false }), AGORA), false);
  assert.equal(tarefaAtrasada(t({ dataPrazo: new Date(2026, 9, 14, 23, 59), prazoComHora: false }), AGORA), true);
  assert.equal(tarefaAtrasada(t({ dataPrazo: new Date(2026, 9, 15, 9, 0), prazoComHora: true }), AGORA), true);
  assert.equal(tarefaAtrasada(t({ status: STATUS_CONCLUIDA, dataPrazo: new Date(2020, 0, 1) }), AGORA), false);
  assert.equal(tarefaAtrasada(t({}), AGORA), false);
});

test('agenda: agrupa por proximidade e ignora concluídas', () => {
  const g = agruparAgenda(
    [
      t({ id: '1', dataPrazo: new Date(2026, 9, 13, 23, 59) }),
      t({ id: '2', dataPrazo: new Date(2026, 9, 15, 23, 59) }),
      t({ id: '3', dataPrazo: new Date(2026, 9, 16, 23, 59) }),
      t({ id: '4', dataPrazo: new Date(2026, 9, 20, 10, 0) }),
      t({ id: '5', dataPrazo: new Date(2026, 10, 30, 10, 0) }),
      t({ id: '6' }),
      t({ id: '7', status: STATUS_CONCLUIDA, dataPrazo: new Date(2026, 9, 15, 10, 0) }),
    ],
    AGORA
  );
  const ids = (k) => g[k].map((x) => x.id);
  assert.deepEqual(ids('atrasadas'), ['1']);
  assert.deepEqual(ids('hoje'), ['2']);
  assert.deepEqual(ids('amanha'), ['3']);
  assert.deepEqual(ids('semana'), ['4']);
  assert.deepEqual(ids('depois'), ['5']);
  assert.deepEqual(ids('semPrazo'), ['6']);
});

test('permissões: dependente só muda status do que executa; adulto gerencia', () => {
  const dep = permissoes({ papel: PAPEL_DEPENDENTE, uid: 'c', tarefa: { executorId: 'c' } });
  assert.equal(dep.mudarStatus, true);
  assert.equal(dep.criarTarefa, false);
  assert.equal(dep.editarTarefa, false);
  assert.equal(dep.excluirTarefa, false);
  assert.equal(permissoes({ papel: PAPEL_DEPENDENTE, uid: 'c', tarefa: { executorId: 'a' } }).mudarStatus, false);
  const adulto = permissoes({ papel: PAPEL_ADULTO, uid: 'a', tarefa: { executorId: 'b' }, ehAdmin: true });
  assert.ok(adulto.criarTarefa && adulto.editarTarefa && adulto.excluirTarefa && adulto.mudarStatus && adulto.gerenciarGrupo);
});

test('insight: avisa quando uma pessoa concentra 60% ou mais da carga mental', () => {
  const carga = calcularCarga(membros, [t({ pesoCognitivo: 5 }), t({ pesoCognitivo: 1, planejadorId: 'b' })], { agora: AGORA });
  const nomeDe = (id) => (id === 'a' ? 'Ana' : 'Bruno');
  assert.match(insightDeEquilibrio(carga, nomeDe), /Ana concentra 83%/);
  assert.equal(insightDeEquilibrio({ linhas: [{}], totalPlanejamento: 0, totalExecucao: 0 }, nomeDe), null);
});
