// Regras de negócio puras (sem Firebase): carga mental/física, rodízio, agenda.
// Ficam separadas para poderem ser testadas com `npm test`.

import { inicioDoDia, mesmoDia, somarDias, somarMeses, prazoDa, toDate } from './datas.js';

export const STATUS_PENDENTE = 'Pendente';
export const STATUS_EM_ANDAMENTO = 'Em Andamento';
export const STATUS_CONCLUIDA = 'Concluída';
export const ORDEM_STATUS = [STATUS_PENDENTE, STATUS_EM_ANDAMENTO, STATUS_CONCLUIDA];

export const PAPEL_ADULTO = 'Adulto';
export const PAPEL_DEPENDENTE = 'Criança/Dependente';

export const FREQUENCIAS = [
  { valor: 'diaria', rotulo: 'Todo dia' },
  { valor: 'semanal', rotulo: 'Toda semana' },
  { valor: 'mensal', rotulo: 'Todo mês' },
];

export const pesoDe = (tarefa) => Number(tarefa?.pesoCognitivo) || 1;
export const estaConcluida = (t) => t?.status === STATUS_CONCLUIDA;

/** Janela de dias de cada período do dashboard (null = sem limite). */
export const PERIODOS = [
  { valor: 'semana', rotulo: '7 dias', dias: 7 },
  { valor: 'mes', rotulo: '30 dias', dias: 30 },
  { valor: 'tudo', rotulo: 'Tudo', dias: null },
];

/**
 * Uma tarefa entra no período se estiver ativa (a carga ainda existe) ou
 * se foi criada/concluída dentro da janela.
 */
export function tarefaNoPeriodo(tarefa, periodo, agora = new Date()) {
  const cfg = PERIODOS.find((p) => p.valor === periodo);
  if (!cfg || cfg.dias == null) return true;
  if (!estaConcluida(tarefa)) return true;
  const limite = somarDias(agora, -cfg.dias).getTime();
  const criada = toDate(tarefa.createdAt)?.getTime() ?? 0;
  const concluida = toDate(tarefa.dataConclusao)?.getTime() ?? 0;
  return criada >= limite || concluida >= limite;
}

/**
 * RF07 — carga mental (quem planeja) e trabalho físico (quem executa),
 * pesados pelo pesoCognitivo. Retorna uma linha por membro.
 */
export function calcularCarga(membros, tarefas, { periodo = 'tudo', apenasAtivas = false, agora = new Date() } = {}) {
  const linhas = membros.map((m) => ({ uid: m.uid, planejamento: 0, execucao: 0 }));
  const porUid = Object.fromEntries(linhas.map((l) => [l.uid, l]));

  tarefas.forEach((t) => {
    if (apenasAtivas && estaConcluida(t)) return;
    if (!tarefaNoPeriodo(t, periodo, agora)) return;
    const peso = pesoDe(t);
    if (t.planejadorId && porUid[t.planejadorId]) porUid[t.planejadorId].planejamento += peso;
    if (t.executorId && porUid[t.executorId]) porUid[t.executorId].execucao += peso;
  });

  const totalPlanejamento = linhas.reduce((s, l) => s + l.planejamento, 0);
  const totalExecucao = linhas.reduce((s, l) => s + l.execucao, 0);
  return {
    linhas: linhas.map((l) => ({
      ...l,
      pctPlanejamento: totalPlanejamento ? Math.round((l.planejamento / totalPlanejamento) * 100) : 0,
      pctExecucao: totalExecucao ? Math.round((l.execucao / totalExecucao) * 100) : 0,
    })),
    totalPlanejamento,
    totalExecucao,
  };
}

/** Frase de alerta quando uma pessoa concentra a maior parte da carga. */
export function insightDeEquilibrio(carga, nomeDe) {
  if (carga.linhas.length < 2) return null;
  const mental = [...carga.linhas].sort((a, b) => b.pctPlanejamento - a.pctPlanejamento)[0];
  const fisico = [...carga.linhas].sort((a, b) => b.pctExecucao - a.pctExecucao)[0];
  if (carga.totalPlanejamento && mental.pctPlanejamento >= 60) {
    return `${nomeDe(mental.uid)} concentra ${mental.pctPlanejamento}% da carga mental. Que tal dividir quem planeja?`;
  }
  if (carga.totalExecucao && fisico.pctExecucao >= 60) {
    return `${nomeDe(fisico.uid)} está com ${fisico.pctExecucao}% do trabalho físico. Vale redistribuir algumas tarefas.`;
  }
  if (carga.totalPlanejamento || carga.totalExecucao) return 'A divisão está equilibrada por enquanto. 🌿';
  return null;
}

/**
 * RF09 — rodízio automático pela MENOR carga de execução.
 * Considera só adultos (dependentes não entram no rodízio, se houver adulto),
 * soma o peso do que cada um já tem em aberto + o que concluiu nos últimos
 * 30 dias, e desempata evitando repetir o último executor da tarefa.
 */
export function sugerirExecutor(membros, tarefas, tarefaOriginal, agora = new Date()) {
  if (!membros.length) return null;
  const adultos = membros.filter((m) => m.papelPadrao !== PAPEL_DEPENDENTE);
  const candidatos = adultos.length ? adultos : membros;
  if (candidatos.length === 1) return candidatos[0].uid;

  const limite = somarDias(agora, -30).getTime();
  const carga = Object.fromEntries(candidatos.map((m) => [m.uid, 0]));
  tarefas.forEach((t) => {
    if (!(t.executorId in carga)) return;
    const concluidaRecente = estaConcluida(t) && (toDate(t.dataConclusao)?.getTime() ?? 0) >= limite;
    if (!estaConcluida(t) || concluidaRecente) carga[t.executorId] += pesoDe(t);
  });

  return [...candidatos].sort((a, b) => {
    if (carga[a.uid] !== carga[b.uid]) return carga[a.uid] - carga[b.uid];
    const aRepete = a.uid === tarefaOriginal?.executorId ? 1 : 0;
    const bRepete = b.uid === tarefaOriginal?.executorId ? 1 : 0;
    if (aRepete !== bRepete) return aRepete - bRepete;
    return (a.nome || '').localeCompare(b.nome || '', 'pt-BR');
  })[0].uid;
}

/** Próximo prazo de uma tarefa recorrente (sempre no futuro). */
export function proximoPrazo(tarefa, concluidaEm = new Date(), agora = new Date()) {
  const base = prazoDa(tarefa) || concluidaEm;
  const passo = (d) => {
    if (tarefa.frequencia === 'diaria') return somarDias(d, 1);
    if (tarefa.frequencia === 'mensal') return somarMeses(d, 1);
    return somarDias(d, 7);
  };
  let proximo = passo(base);
  for (let i = 0; i < 400 && proximo.getTime() <= agora.getTime(); i += 1) proximo = passo(proximo);
  return proximo;
}

/** Agrupa tarefas ativas por proximidade do prazo (linha do tempo de antecipação). */
export const GRUPOS_AGENDA = [
  { chave: 'atrasadas', rotulo: 'Atrasadas' },
  { chave: 'hoje', rotulo: 'Hoje' },
  { chave: 'amanha', rotulo: 'Amanhã' },
  { chave: 'semana', rotulo: 'Próximos 7 dias' },
  { chave: 'depois', rotulo: 'Mais adiante' },
  { chave: 'semPrazo', rotulo: 'Sem prazo' },
];

export function agruparAgenda(tarefas, agora = new Date()) {
  const hoje = inicioDoDia(agora);
  const amanha = somarDias(hoje, 1);
  const limiteSemana = somarDias(hoje, 8);
  const grupos = Object.fromEntries(GRUPOS_AGENDA.map((g) => [g.chave, []]));

  tarefas
    .filter((t) => !estaConcluida(t))
    .forEach((t) => {
      const prazo = prazoDa(t);
      if (!prazo) grupos.semPrazo.push(t);
      else if (prazo.getTime() < agora.getTime() && !mesmoDia(prazo, agora)) grupos.atrasadas.push(t);
      else if (prazo.getTime() < agora.getTime() && t.prazoComHora) grupos.atrasadas.push(t);
      else if (mesmoDia(prazo, hoje)) grupos.hoje.push(t);
      else if (mesmoDia(prazo, amanha)) grupos.amanha.push(t);
      else if (prazo < limiteSemana) grupos.semana.push(t);
      else grupos.depois.push(t);
    });

  const porPrazo = (a, b) => (prazoDa(a)?.getTime() ?? 0) - (prazoDa(b)?.getTime() ?? 0);
  Object.values(grupos).forEach((lista) => lista.sort(porPrazo));
  return grupos;
}

export function tarefaAtrasada(tarefa, agora = new Date()) {
  if (estaConcluida(tarefa)) return false;
  const prazo = prazoDa(tarefa);
  if (!prazo) return false;
  return tarefa.prazoComHora ? prazo.getTime() < agora.getTime() : prazo.getTime() < inicioDoDia(agora).getTime();
}

/**
 * Permissões por papel (Objetivo 5): dependente só acompanha e conclui o que
 * executa, comenta e usa o mural. Adulto gerencia tarefas. Admin gerencia o grupo.
 */
export function permissoes({ papel, uid, tarefa, ehAdmin }) {
  const adulto = papel !== PAPEL_DEPENDENTE;
  return {
    criarTarefa: adulto,
    editarTarefa: adulto,
    excluirTarefa: adulto,
    mudarStatus: adulto || tarefa?.executorId === uid,
    gerenciarGrupo: !!ehAdmin,
  };
}
