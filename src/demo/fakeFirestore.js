// Substitui "firebase/firestore" no modo demo: um Firestore em memória, salvo
// no localStorage, com as mesmas funções que o site usa (doc, collection,
// query, onSnapshot, writeBatch, serverTimestamp…). Vale também entre abas.

import { montarBancoDemo } from './seed.js';

const CHAVE = 'menteleve_demo_db_v1';

export class Timestamp {
  constructor(ms) {
    this.ms = ms;
  }
  toDate() {
    return new Date(this.ms);
  }
  toMillis() {
    return this.ms;
  }
  toJSON() {
    return { __ts: this.ms };
  }
  static now() {
    return new Timestamp(Date.now());
  }
  static fromDate(d) {
    return new Timestamp(d.getTime());
  }
  static fromMillis(ms) {
    return new Timestamp(ms);
  }
}

const SERVER_TS = { __servidor: true };
export const serverTimestamp = () => SERVER_TS;

const APAGAR_CAMPO = { __apagar: true };
export const deleteField = () => APAGAR_CAMPO;
const semCamposApagados = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== APAGAR_CAMPO));

const reviver = (_k, v) => (v && typeof v === 'object' && '__ts' in v ? new Timestamp(v.__ts) : v);
const clonar = (obj) => JSON.parse(JSON.stringify(obj), reviver);

/** Resolve serverTimestamp() e Date em Timestamp, recursivamente. */
function resolver(valor, agora) {
  if (valor === SERVER_TS) return new Timestamp(agora);
  if (valor === APAGAR_CAMPO) return valor;
  if (valor instanceof Date) return Timestamp.fromDate(valor);
  if (Array.isArray(valor)) return valor.map((v) => resolver(v, agora));
  if (valor && typeof valor === 'object' && !(valor instanceof Timestamp)) {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, resolver(v, agora)]));
  }
  return valor;
}

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) return JSON.parse(bruto, reviver);
  } catch {
    // monta o exemplo abaixo
  }
  return montarBancoDemo((ms) => new Timestamp(ms));
}

let store = carregar();
const ouvintes = new Set();

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(store));
  } catch {
    // sem persistência
  }
}

function notificar() {
  ouvintes.forEach((l) => l.checar());
}

if (typeof window !== 'undefined') {
  // outra aba mexeu no banco → recarrega e avisa os ouvintes desta aba
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) {
      store = carregar();
      notificar();
    }
  });
  window.__resetarDemo = () => {
    localStorage.removeItem(CHAVE);
    localStorage.removeItem('menteleve_demo_usuarios_v1');
    sessionStorage.clear();
    location.reload();
  };
}

// ───────── referências ─────────
const ref = (tipo, path) => ({ type: tipo, path, id: path.split('/').pop() });
const caminho = (args) => args.filter((s) => typeof s === 'string').join('/');

export const getFirestore = () => ({ __fake: true });

export function collection(base, ...segs) {
  const prefixo = base && base.type === 'document' ? `${base.path}/` : '';
  return ref('collection', prefixo + caminho(segs));
}

export function doc(base, ...segs) {
  if (base && base.type === 'collection' && segs.length === 0) {
    return ref('document', `${base.path}/${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36).slice(-4)}`);
  }
  const prefixo = base && (base.type === 'collection' || base.type === 'document') ? `${base.path}/` : '';
  return ref('document', prefixo + caminho(segs));
}

export const orderBy = (campo, dir = 'asc') => ({ tipo: 'orderBy', campo, dir });
export const where = (campo, op, valor) => ({ tipo: 'where', campo, op, valor });
export const limit = (n) => ({ tipo: 'limit', n });
export const query = (colecao, ...constraints) => ({ type: 'query', path: colecao.path, constraints });

// ───────── leitura ─────────
const filhosDe = (path) =>
  Object.keys(store).filter((k) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes('/'));

function valorOrdenavel(v) {
  if (v instanceof Timestamp) return v.ms;
  return v;
}

function snapDoc(path) {
  const dados = store[path];
  const r = ref('document', path);
  return { id: r.id, ref: r, exists: () => dados !== undefined, data: () => (dados === undefined ? undefined : clonar(dados)) };
}

function executarConsulta(q) {
  const colecao = q.type === 'query' ? q.path : q.path;
  let caminhos = filhosDe(colecao);
  const constraints = q.type === 'query' ? q.constraints : [];

  constraints
    .filter((c) => c.tipo === 'where')
    .forEach((c) => {
      caminhos = caminhos.filter((p) => {
        const v = valorOrdenavel(store[p][c.campo]);
        if (c.op === '==') return v === valorOrdenavel(c.valor);
        return true;
      });
    });

  constraints
    .filter((c) => c.tipo === 'orderBy')
    .reverse()
    .forEach((c) => {
      caminhos = caminhos.filter((p) => store[p][c.campo] !== undefined);
      caminhos.sort((a, b) => {
        const x = valorOrdenavel(store[a][c.campo]);
        const y = valorOrdenavel(store[b][c.campo]);
        const r = typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y;
        return c.dir === 'desc' ? -r : r;
      });
    });

  const lim = constraints.find((c) => c.tipo === 'limit');
  if (lim) caminhos = caminhos.slice(0, lim.n);

  const docs = caminhos.map(snapDoc);
  return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) };
}

const ehDoc = (r) => r.type === 'document';
const instantaneo = (r) => (ehDoc(r) ? snapDoc(r.path) : executarConsulta(r));
const assinatura = (r) => JSON.stringify(ehDoc(r) ? store[r.path] ?? null : executarConsulta(r).docs.map((d) => [d.id, store[d.ref.path]]));

export const getDoc = async (r) => snapDoc(r.path);
export const getDocs = async (q) => executarConsulta(q);

export function onSnapshot(alvo, onNext, onError) {
  let ultima = null;
  let ativo = true;
  const ouvinte = {
    checar() {
      if (!ativo) return;
      try {
        const sig = assinatura(alvo);
        if (sig === ultima) return;
        ultima = sig;
        onNext(instantaneo(alvo));
      } catch (e) {
        onError?.(e);
      }
    },
  };
  ouvintes.add(ouvinte);
  setTimeout(() => ouvinte.checar(), 0);
  return () => {
    ativo = false;
    ouvintes.delete(ouvinte);
  };
}

// ───────── escrita ─────────
const erro = (code, message) => Object.assign(new Error(message || code), { code });

function aplicar(alvo, op, agora) {
  const { path } = op.ref;
  if (op.tipo === 'delete') {
    delete alvo[path];
  } else if (op.tipo === 'set') {
    const novo = resolver(op.data, agora);
    alvo[path] = semCamposApagados(op.merge ? { ...(alvo[path] || {}), ...novo } : novo);
  } else if (op.tipo === 'update') {
    if (alvo[path] === undefined) throw erro('not-found', `Documento não existe: ${path}`);
    alvo[path] = semCamposApagados({ ...alvo[path], ...resolver(op.data, agora) });
  }
}

function confirmar(ops) {
  const agora = Date.now();
  const copia = { ...store };
  ops.forEach((op) => aplicar(copia, op, agora)); // se falhar, o banco real não muda
  store = copia;
  salvar();
  notificar();
}

export const setDoc = async (r, data, opcoes) => confirmar([{ tipo: 'set', ref: r, data, merge: !!opcoes?.merge }]);
export const updateDoc = async (r, data) => confirmar([{ tipo: 'update', ref: r, data }]);
export const deleteDoc = async (r) => confirmar([{ tipo: 'delete', ref: r }]);

export async function addDoc(colecao, data) {
  const r = doc(colecao);
  confirmar([{ tipo: 'set', ref: r, data }]);
  return r;
}

export function writeBatch() {
  const ops = [];
  const lote = {
    set(r, data, opcoes) {
      ops.push({ tipo: 'set', ref: r, data, merge: !!opcoes?.merge });
      return lote;
    },
    update(r, data) {
      ops.push({ tipo: 'update', ref: r, data });
      return lote;
    },
    delete(r) {
      ops.push({ tipo: 'delete', ref: r });
      return lote;
    },
    async commit() {
      confirmar(ops);
    },
  };
  return lote;
}

/** Transação do modo demo: lê o estado atual, junta as escritas e confirma tudo de uma vez. */
export async function runTransaction(_db, atualizar) {
  const ops = [];
  const tx = {
    get: async (r) => snapDoc(r.path),
    set(r, data, opcoes) {
      ops.push({ tipo: 'set', ref: r, data, merge: !!opcoes?.merge });
      return tx;
    },
    update(r, data) {
      ops.push({ tipo: 'update', ref: r, data });
      return tx;
    },
    delete(r) {
      ops.push({ tipo: 'delete', ref: r });
      return tx;
    },
  };
  const resultado = await atualizar(tx);
  confirmar(ops);
  return resultado;
}
