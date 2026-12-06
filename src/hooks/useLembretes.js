import { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { estaConcluida } from '../lib/carga.js';
import { prazoDa } from '../lib/datas.js';

// RF06 no navegador: sem Cloud Functions/plano Blaze, os avisos funcionam
// enquanto o site estiver aberto (em qualquer aba). Cada aviso é mostrado uma vez.
const ANTECEDENCIA_MS = 15 * 60 * 1000;
const CHAVE = 'ml_lembretes_enviados';

function lerEnviados() {
  try {
    return new Set(JSON.parse(localStorage.getItem(CHAVE) || '[]'));
  } catch {
    return new Set();
  }
}

function gravarEnviados(set) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...set].slice(-200)));
  } catch {
    // sem localStorage: o aviso pode repetir, sem problema
  }
}

export function avisoDoNavegadorDisponivel() {
  return typeof Notification !== 'undefined';
}

function notificarNavegador(titulo, corpo) {
  if (!avisoDoNavegadorDisponivel() || Notification.permission !== 'granted') return;
  try {
    new Notification(titulo, { body: corpo, icon: '/favicon.svg' });
  } catch {
    // alguns navegadores móveis só aceitam via service worker
  }
}

export function useLembretes() {
  const { tarefas, uid, nomeDe, status } = useApp();
  const { toast } = useUi();
  const vistas = useRef(new Set());
  const iniciouEm = useRef(Date.now());

  // Lembrete de prazo: 15 min antes, para o EXECUTOR.
  useEffect(() => {
    if (status !== 'ok') return undefined;
    function checar() {
      const agora = Date.now();
      const enviados = lerEnviados();
      let mudou = false;
      tarefas.forEach((t) => {
        if (t.executorId !== uid || estaConcluida(t) || !t.prazoComHora) return;
        const prazo = prazoDa(t)?.getTime();
        if (!prazo) return;
        const falta = prazo - agora;
        if (falta > ANTECEDENCIA_MS || falta < -60 * 60 * 1000) return;
        const chave = `${t.id}:${prazo}`;
        if (enviados.has(chave)) return;
        enviados.add(chave);
        mudou = true;
        const corpo =
          falta > 0 ? `"${t.titulo}" vence em ${Math.max(1, Math.round(falta / 60000))} min.` : `"${t.titulo}" acabou de vencer.`;
        toast(`🔔 ${corpo}`, 'info', 8000);
        notificarNavegador('MenteLeve 🌿', corpo);
      });
      if (mudou) gravarEnviados(enviados);
    }
    checar();
    const id = setInterval(checar, 30000);
    return () => clearInterval(id);
  }, [tarefas, uid, status, toast]);

  // Aviso de nova atribuição: alguém criou uma tarefa para MIM enquanto o site está aberto.
  useEffect(() => {
    if (status !== 'ok') return;
    const carregandoInicio = Date.now() - iniciouEm.current < 2500;
    tarefas.forEach((t) => {
      if (vistas.current.has(t.id)) return;
      vistas.current.add(t.id);
      if (carregandoInicio) return;
      if (t.executorId === uid && t.criadoPor && t.criadoPor !== uid) {
        const corpo = `${nomeDe(t.criadoPor)} atribuiu "${t.titulo}" a você.`;
        toast(`📌 ${corpo}`, 'info', 7000);
        notificarNavegador('Nova tarefa para você', corpo);
      }
    });
  }, [tarefas, uid, status, nomeDe, toast]);
}

export async function pedirPermissaoNavegador() {
  if (!avisoDoNavegadorDisponivel()) return 'indisponivel';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}
