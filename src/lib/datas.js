// Utilitários de data. O app antigo guardava o prazo como texto "dd/mm/yyyy";
// o site novo guarda Timestamp, mas continua lendo os dois formatos.

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const pad = (n) => String(n).padStart(2, '0');

/** Aceita Timestamp do Firestore, Date, "dd/mm/yyyy" (legado) ou ISO. */
export function toDate(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  if (typeof valor.toDate === 'function') return valor.toDate();
  if (typeof valor === 'string') {
    const m = valor.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 0, 0);
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function inicioDoDia(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function somarDias(d, dias) {
  const x = new Date(d);
  x.setDate(x.getDate() + dias);
  return x;
}

export function somarMeses(d, meses) {
  const x = new Date(d);
  const dia = x.getDate();
  x.setDate(1);
  x.setMonth(x.getMonth() + meses);
  const ultimo = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(dia, ultimo));
  return x;
}

export function mesmoDia(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatarData(d) {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatarHora(d) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatarDataCurta(d) {
  return `${DIAS_CURTOS[d.getDay()]}, ${d.getDate()} ${MESES_CURTOS[d.getMonth()]}`;
}

export function dataDeHoje(d = new Date()) {
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** Prazo da tarefa como Date (ou null). */
export function prazoDa(tarefa) {
  return toDate(tarefa?.dataPrazo);
}

/** Texto do prazo para o card: "qui, 15 out · 18:30" (hora só se foi informada). */
export function textoPrazo(tarefa, agora = new Date()) {
  const d = prazoDa(tarefa);
  if (!d) return '';
  let base;
  const amanha = somarDias(agora, 1);
  if (mesmoDia(d, agora)) base = 'Hoje';
  else if (mesmoDia(d, amanha)) base = 'Amanhã';
  else base = formatarDataCurta(d);
  return tarefa.prazoComHora ? `${base} · ${formatarHora(d)}` : base;
}

export function relativo(d, agora = new Date()) {
  if (!d) return '';
  const seg = Math.round((agora.getTime() - d.getTime()) / 1000);
  if (seg < 45) return 'agora há pouco';
  const min = Math.round(seg / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.round(h / 24);
  if (dias < 7) return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${formatarHora(d)}`;
}

// <input type="date"> / <input type="time">
export function paraInputData(d) {
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';
}

export function paraInputHora(d, comHora) {
  return d && comHora ? formatarHora(d) : '';
}

/** Junta os dois inputs. Sem hora, o prazo vale até o fim do dia. */
export function combinarDataHora(dataStr, horaStr) {
  if (!dataStr) return { data: null, comHora: false };
  const [a, m, d] = dataStr.split('-').map(Number);
  if (horaStr) {
    const [h, min] = horaStr.split(':').map(Number);
    return { data: new Date(a, m - 1, d, h, min, 0, 0), comHora: true };
  }
  return { data: new Date(a, m - 1, d, 23, 59, 0, 0), comHora: false };
}
