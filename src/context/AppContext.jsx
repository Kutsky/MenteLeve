import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, collection, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { garantirPerfil, cadastroEstaEmAndamento } from '../services/authService';
import { garantirCategoriasPadrao, escutarCategorias } from '../services/categoriaService';
import { escutarTarefas } from '../services/taskService';
import { PAPEL_ADULTO, PAPEL_DEPENDENTE } from '../lib/carga.js';

const AppCtx = createContext(null);

/**
 * Fonte única dos dados em tempo real: login, perfil, grupo, membros,
 * categorias e tarefas. Cada listener é aberto UMA vez aqui (o app antigo
 * buscava os membros uma única vez em cada uma das 4 telas).
 *
 * status:
 *   'carregando' | 'anonimo' | 'semGrupo' | 'ok'
 */
export function AppProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined); // undefined = ainda não sabemos
  // Perfil e vínculo guardam a QUEM pertencem. Sem isso, no render logo após o
  // login ainda valia o "perfil = null" da pessoa anterior e a tela de grupo
  // abria antes de usuarios/{uid} existir (o cadastro falhava com "documento não existe").
  const [perfilInfo, setPerfilInfo] = useState(null); // { uid, data }
  const [vinculoInfo, setVinculoInfo] = useState(null); // { chave: 'uid/grupoId', data }
  const [grupo, setGrupo] = useState(null);
  const [membrosBase, setMembrosBase] = useState([]);
  const [usuariosPorUid, setUsuariosPorUid] = useState({});
  const [categorias, setCategorias] = useState([]);
  const [tarefas, setTarefas] = useState([]);
  const [erro, setErro] = useState(null);

  const uid = usuario?.uid;
  const perfil = usuario === undefined ? undefined : usuario === null ? null : perfilInfo?.uid === uid ? perfilInfo.data : undefined;
  const grupoId = perfil?.grupoId || null;
  const chaveVinculo = uid && grupoId ? `${uid}/${grupoId}` : null;
  const vinculo = chaveVinculo && vinculoInfo?.chave === chaveVinculo ? vinculoInfo.data : undefined;

  // 1) Login
  useEffect(() => onAuthStateChanged(auth, (u) => setUsuario(u || null)), []);

  // 2) Perfil (usuarios/{uid}) — criado na hora se não existir (ex.: Google)
  useEffect(() => {
    if (!usuario) return undefined;
    return onSnapshot(
      doc(db, 'usuarios', usuario.uid),
      (snap) => {
        if (snap.exists()) setPerfilInfo({ uid: usuario.uid, data: snap.data() });
        else if (!cadastroEstaEmAndamento()) garantirPerfil(usuario).catch((e) => setErro(e));
      },
      (e) => setErro(e)
    );
  }, [usuario]);

  // 3) Vínculo com o grupo. Se o admin remover a pessoa, esse doc some e o
  //    site a leva para "criar ou entrar em um grupo".
  useEffect(() => {
    if (!chaveVinculo) return undefined;
    return onSnapshot(
      doc(db, 'gruposFamiliares', grupoId, 'membros', uid),
      (snap) => setVinculoInfo({ chave: chaveVinculo, data: snap.exists() ? snap.data() : null }),
      (e) => setErro(e)
    );
  }, [chaveVinculo, uid, grupoId]);

  const status = useMemo(() => {
    if (usuario === undefined) return 'carregando';
    if (usuario === null) return 'anonimo';
    if (perfil === undefined) return 'carregando';
    if (!grupoId) return 'semGrupo';
    if (vinculo === undefined) return 'carregando';
    if (vinculo === null) return 'semGrupo';
    return 'ok';
  }, [usuario, perfil, grupoId, vinculo]);

  const removidoDoGrupo = status === 'semGrupo' && !!grupoId && vinculo === null;
  const ativo = status === 'ok';

  // 4) Dados do grupo (só com vínculo confirmado)
  useEffect(() => {
    if (!ativo) {
      setGrupo(null);
      setMembrosBase([]);
      setTarefas([]);
      return undefined;
    }
    const unsubs = [
      onSnapshot(doc(db, 'gruposFamiliares', grupoId), (s) => setGrupo(s.exists() ? { id: s.id, ...s.data() } : null), setErro),
      onSnapshot(
        collection(db, 'gruposFamiliares', grupoId, 'membros'),
        (s) => setMembrosBase(s.docs.map((d) => ({ uid: d.id, ...d.data() }))),
        setErro
      ),
      escutarTarefas(grupoId, setTarefas, setErro),
    ];
    return () => unsubs.forEach((u) => u());
  }, [ativo, grupoId]);

  // 5) Nome/e-mail de cada membro (usuarios/{uid}), em tempo real
  const chaveMembros = membrosBase.map((m) => m.uid).sort().join(',');
  useEffect(() => {
    if (!chaveMembros) return undefined;
    const unsubs = chaveMembros.split(',').map((id) =>
      onSnapshot(
        doc(db, 'usuarios', id),
        (s) => setUsuariosPorUid((prev) => ({ ...prev, [id]: s.exists() ? s.data() : {} })),
        () => {}
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [chaveMembros]);

  // 6) Categorias (globais)
  useEffect(() => {
    if (!usuario) return undefined;
    garantirCategoriasPadrao().catch(() => {});
    return escutarCategorias(setCategorias, () => {});
  }, [usuario]);

  const membros = useMemo(
    () =>
      membrosBase
        .map((m) => ({ ...m, nome: usuariosPorUid[m.uid]?.nome || '', email: usuariosPorUid[m.uid]?.email || '' }))
        .sort((a, b) => (a.uid === grupo?.adminId ? -1 : b.uid === grupo?.adminId ? 1 : a.nome.localeCompare(b.nome, 'pt-BR'))),
    [membrosBase, usuariosPorUid, grupo?.adminId]
  );

  const value = useMemo(() => {
    const categoriasPorId = Object.fromEntries(categorias.map((c) => [c.id, c]));
    const membrosPorUid = Object.fromEntries(membros.map((m) => [m.uid, m]));
    const papel = vinculo?.papelPadrao || perfil?.papelPadrao || PAPEL_ADULTO;
    const primeiroNome = (nome) => (nome || '').trim().split(' ')[0];
    return {
      usuario,
      perfil,
      uid,
      status,
      removidoDoGrupo,
      erro,
      limparErro: () => setErro(null),
      grupoId,
      grupo,
      membros,
      membrosPorUid,
      categorias,
      categoriasPorId,
      tarefas,
      papel,
      ehDependente: papel === PAPEL_DEPENDENTE,
      souAdmin: !!grupo && grupo.adminId === uid,
      primeiroNome,
      /** "Você" para mim, primeiro nome para os outros. */
      nomeDe: (id) => (!id ? '—' : id === uid ? 'Você' : primeiroNome(membrosPorUid[id]?.nome) || 'Alguém'),
      nomeCompletoDe: (id) => membrosPorUid[id]?.nome || 'Alguém',
    };
  }, [usuario, perfil, uid, status, removidoDoGrupo, erro, grupoId, grupo, membros, categorias, tarefas, vinculo]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('useApp precisa estar dentro de <AppProvider>');
  return ctx;
}
