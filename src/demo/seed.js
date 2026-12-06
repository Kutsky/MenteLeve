// Dados de exemplo do modo demo (`npm run demo`). Nada aqui vai para o Firebase.

export const SENHA_DEMO = '123456';

export const USUARIOS_DEMO = [
  { uid: 'demo-ana', nome: 'Ana Silva', email: 'ana@demo.com' },
  { uid: 'demo-bruno', nome: 'Bruno Silva', email: 'bruno@demo.com' },
  { uid: 'demo-duda', nome: 'Duda Silva', email: 'duda@demo.com' },
];

export const CATEGORIAS_DEMO = [
  { id: 'cat-alimentacao', nome: 'Alimentação', corHex: '#D07030' },
  { id: 'cat-limpeza', nome: 'Limpeza', corHex: '#2E7D9B' },
  { id: 'cat-filhos', nome: 'Filhos', corHex: '#D0391B' },
  { id: 'cat-financas', nome: 'Finanças', corHex: '#3A7A6A' },
  { id: 'cat-manutencao', nome: 'Manutenção', corHex: '#7A5C2E' },
  { id: 'cat-saude', nome: 'Saúde', corHex: '#B44F7E' },
];

/** Monta o "banco" inicial: { 'caminho/do/doc': { ...dados } }. `ts(ms)` cria um Timestamp. */
export function montarBancoDemo(ts) {
  const agora = Date.now();
  const dia = 24 * 3600 * 1000;
  const em = (dias, h = 12, min = 0) => {
    const d = new Date(agora + dias * dia);
    d.setHours(h, min, 0, 0);
    return d.getTime();
  };
  const G = 'gruposFamiliares/demo-grupo';
  const db = {};

  USUARIOS_DEMO.forEach((u, i) => {
    db[`usuarios/${u.uid}`] = {
      nome: u.nome,
      email: u.email,
      grupoId: 'demo-grupo',
      papelPadrao: i === 2 ? 'Criança/Dependente' : 'Adulto',
      createdAt: ts(agora - 30 * dia),
    };
  });

  CATEGORIAS_DEMO.forEach(({ id, ...c }) => {
    db[`categorias/${id}`] = c;
  });

  db[G] = { nomeFamilia: 'Família Silva', adminId: 'demo-ana', createdAt: ts(agora - 30 * dia) };
  db[`${G}/config/convites`] = { codigoAdulto: 'DEMO42', codigoDependente: 'KIDS42' };
  db['convites/DEMO42'] = { grupoId: 'demo-grupo', adminId: 'demo-ana', papel: 'Adulto', createdAt: ts(agora - 30 * dia) };
  db['convites/KIDS42'] = { grupoId: 'demo-grupo', adminId: 'demo-ana', papel: 'Criança/Dependente', createdAt: ts(agora - 30 * dia) };
  db[`${G}/membros/demo-ana`] = { papelPadrao: 'Adulto', entrouEm: ts(agora - 30 * dia) };
  db[`${G}/membros/demo-bruno`] = { papelPadrao: 'Adulto', entrouEm: ts(agora - 29 * dia), codigo: 'DEMO42' };
  db[`${G}/membros/demo-duda`] = { papelPadrao: 'Criança/Dependente', entrouEm: ts(agora - 28 * dia), codigo: 'KIDS42' };

  const tarefa = (id, t) => {
    db[`${G}/tarefas/${id}`] = {
      descricao: '',
      recorrente: false,
      frequencia: null,
      prazoComHora: false,
      dataPrazo: null,
      dataConclusao: null,
      proximaGerada: false,
      criadoPor: t.planejadorId,
      ...t,
    };
  };

  tarefa('t1', {
    titulo: 'Agendar dentista das crianças', categoriaId: 'cat-saude', planejadorId: 'demo-ana', executorId: 'demo-ana',
    pesoCognitivo: 4, status: 'Pendente', dataPrazo: ts(em(-1, 18)), createdAt: ts(agora - 6 * dia),
    descricao: 'Ligar para a clínica e ver horário depois das 17h.',
  });
  tarefa('t2', {
    titulo: 'Fazer a feira da semana', categoriaId: 'cat-alimentacao', planejadorId: 'demo-ana', executorId: 'demo-bruno',
    pesoCognitivo: 3, status: 'Em Andamento', recorrente: true, frequencia: 'semanal', dataPrazo: ts(em(0, 19)), createdAt: ts(agora - 5 * dia),
  });
  tarefa('t3', {
    titulo: 'Pagar a conta de luz', categoriaId: 'cat-financas', planejadorId: 'demo-ana', executorId: 'demo-ana',
    pesoCognitivo: 2, status: 'Pendente', dataPrazo: ts(em(2, 12)), createdAt: ts(agora - 2 * dia),
  });
  tarefa('t4', {
    titulo: 'Reunião da escola', categoriaId: 'cat-filhos', planejadorId: 'demo-ana', executorId: 'demo-bruno',
    pesoCognitivo: 5, status: 'Pendente', dataPrazo: ts(em(3, 19, 30)), prazoComHora: true, createdAt: ts(agora - 1 * dia),
    descricao: 'Levar a lista de materiais e perguntar sobre o passeio.',
  });
  tarefa('t5', {
    titulo: 'Tirar o lixo', categoriaId: 'cat-limpeza', planejadorId: 'demo-bruno', executorId: 'demo-duda',
    pesoCognitivo: 1, status: 'Pendente', recorrente: true, frequencia: 'diaria', dataPrazo: ts(em(0, 20)), createdAt: ts(agora - 3 * dia),
  });
  tarefa('t6', {
    titulo: 'Trocar a lâmpada da sala', categoriaId: 'cat-manutencao', planejadorId: 'demo-bruno', executorId: 'demo-bruno',
    pesoCognitivo: 1, status: 'Concluída', dataConclusao: ts(agora - 2 * dia), createdAt: ts(agora - 8 * dia),
  });
  tarefa('t7', {
    titulo: 'Lavar o banheiro', categoriaId: 'cat-limpeza', planejadorId: 'demo-ana', executorId: 'demo-bruno',
    pesoCognitivo: 3, status: 'Concluída', recorrente: true, frequencia: 'semanal', proximaGerada: true,
    dataPrazo: ts(em(-3, 12)), dataConclusao: ts(agora - 3 * dia), createdAt: ts(agora - 10 * dia),
  });
  tarefa('t8', {
    titulo: 'Planejar o cardápio da semana', categoriaId: 'cat-alimentacao', planejadorId: 'demo-ana', executorId: 'demo-ana',
    pesoCognitivo: 4, status: 'Pendente', dataPrazo: ts(em(1, 10)), createdAt: ts(agora - 12 * 3600 * 1000),
  });
  // Tarefa vinda do app antigo: prazo como texto "dd/mm/aaaa". O site continua lendo.
  const d = new Date(agora + 5 * dia);
  const legado = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  tarefa('t9', {
    titulo: 'Renovar o plano de saúde (tarefa do app antigo)', categoriaId: 'cat-saude', planejadorId: 'demo-bruno', executorId: 'demo-bruno',
    pesoCognitivo: 3, status: 'Pendente', dataPrazo: legado, createdAt: ts(agora - 7 * dia),
  });
  // Vence daqui a ~12 min para o executor (Ana) — dispara o lembrete de 15 min.
  tarefa('t10', {
    titulo: 'Ligar para a avó', categoriaId: 'cat-filhos', planejadorId: 'demo-ana', executorId: 'demo-ana',
    pesoCognitivo: 1, status: 'Pendente', dataPrazo: ts(agora + 12 * 60 * 1000), prazoComHora: true, createdAt: ts(agora - 3600 * 1000),
  });

  db[`${G}/tarefas/t4/comentarios/c1`] = { autorId: 'demo-bruno', texto: 'Posso ir sozinho se você tiver reunião.', createdAt: ts(agora - 3 * 3600 * 1000) };
  db[`${G}/tarefas/t4/historico/h1`] = { autorId: 'demo-ana', tipo: 'criada', createdAt: ts(agora - dia) };
  db[`${G}/tarefas/t2/historico/h1`] = { autorId: 'demo-ana', tipo: 'criada', createdAt: ts(agora - 5 * dia) };
  db[`${G}/tarefas/t2/historico/h2`] = { autorId: 'demo-bruno', tipo: 'status', de: 'Pendente', para: 'Em Andamento', createdAt: ts(agora - 3600 * 1000) };

  db[`${G}/muralAvisos/m1`] = {
    autorId: 'demo-ana', tipo: 'Aviso', conteudo: 'Sábado almoço na casa da vovó, saímos às 11h! 🍲', dataPostagem: ts(agora - 5 * 3600 * 1000),
  };
  db[`${G}/muralAvisos/m2`] = {
    autorId: 'demo-bruno', tipo: 'Lista de Compras', conteudo: '', dataPostagem: ts(agora - 4 * 3600 * 1000),
    itens: [
      { id: 'i1', texto: 'Arroz', feito: true },
      { id: 'i2', texto: 'Leite', feito: false },
      { id: 'i3', texto: 'Café', feito: false },
      { id: 'i4', texto: 'Maçãs', feito: false },
    ],
  };
  db[`${G}/muralAvisos/m3`] = {
    autorId: 'demo-ana', tipo: 'Nota', conteudo: 'Senha do wi-fi da visita: está na geladeira.', dataPostagem: ts(agora - 2 * dia),
  };

  return db;
}
