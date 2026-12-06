import { useCallback } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { mudarStatus } from '../services/taskService.js';
import { permissoes, STATUS_CONCLUIDA } from '../lib/carga.js';
import { formatarDataCurta } from '../lib/datas.js';
import { traduzirErro } from '../services/authService.js';

/** Ações sobre tarefas, já com permissão, aviso de erro e mensagem de rodízio. */
export function useAcoes() {
  const { grupoId, uid, papel, souAdmin, membros, tarefas, nomeDe } = useApp();
  const { toast } = useUi();

  const pode = useCallback(
    (tarefa) => permissoes({ papel, uid, tarefa, ehAdmin: souAdmin }),
    [papel, uid, souAdmin]
  );

  const mudar = useCallback(
    async (tarefa, novoStatus) => {
      if (!pode(tarefa).mudarStatus) {
        toast('Só quem executa a tarefa (ou um adulto) pode mudar o status.', 'erro');
        return;
      }
      try {
        const { proxima } = await mudarStatus({ grupoId, tarefa, novoStatus, uid, membros, tarefas });
        if (novoStatus === STATUS_CONCLUIDA) {
          if (proxima) {
            toast(
              `Concluída! Próxima vez: ${nomeDe(proxima.executorId) === 'Você' ? 'você' : nomeDe(proxima.executorId)} executa (${formatarDataCurta(proxima.prazo)}).`
            );
          } else {
            toast('Tarefa concluída. 🎉');
          }
        }
      } catch (e) {
        toast(traduzirErro(e), 'erro');
      }
    },
    [grupoId, uid, membros, tarefas, pode, toast, nomeDe]
  );

  return { pode, mudar };
}
