# MenteLeve — versão site 🌿

Site responsivo (celular e notebook) do MenteLeve, feito em **React + Vite**, com o
**mesmo Firebase** do app (Auth + Firestore, projeto `mind-share-gblka2`) e a mesma
estética. Projeto Integrador / TCC — Yuri & Kauê.

## Rodar

```bash
npm install
cp .env.example .env     # (Windows: copy .env.example .env) preencha com o firebaseConfig (veja abaixo)
npm run dev              # http://localhost:5173
```

**Quer só ver funcionando, sem Firebase?** `npm run demo` abre o site com dados de
exemplo guardados no navegador (família Silva: Ana admin, Bruno, Duda dependente;
senha `123456`; botões de login rápido na tela de entrada). Abra duas abas, entre
com pessoas diferentes e veja o tempo real. `window.__resetarDemo()` no console
restaura os dados.

Outros comandos: `npm test` (regras de carga, rodízio, agenda e permissões),
`npm run build` (gera `dist/`), `npm run preview`.

## Ligar ao Firebase

1. Firebase Console → ⚙ Configurações do projeto → Geral → *Seus apps* → app **Web** (`</>`).
   Copie o `firebaseConfig` para o `.env` (as chaves não são secretas).
2. **Authentication → Método de login**: deixe **E-mail/senha** ligado e ative **Google**
   (basta o botão, não precisa de credencial extra na web).
3. **Authentication → Configurações → Domínios autorizados**: inclua o domínio onde o site
   vai rodar (`localhost` já vem; o `*.web.app` do Hosting também).
4. Firestore: o site lê e grava nas **mesmas coleções do app**, então os dados atuais continuam
   valendo (inclusive tarefas com prazo antigo em texto `dd/mm/aaaa`).

### Publicar (Firebase Hosting)

```bash
npm install -g firebase-tools
firebase login
npm run build
firebase deploy --only hosting
```

### Regras de segurança (`firestore.rules`)

O arquivo fecha o acesso por grupo (só membro lê/escreve nos dados do próprio grupo), valida tipo e
tamanho dos dados e define o papel de quem entra pelo **convite** (um código para adultos, outro
para crianças/dependentes). Elas são testadas no emulador do Firestore:

```bash
npm install
npm run test:rules      # precisa de Java 21+; deve terminar com "fail 0"
```

Rode os testes sempre que mudar `firestore.rules`. Para publicar, cole o arquivo no console
(Firestore Database → Regras → Publicar) ou use `firebase deploy --only firestore:rules`.
Grupos criados antes desta versão só aceitam convites depois que o administrador abre o
**Perfil** uma vez (isso cria os dois códigos novos e remove o código antigo, que ficava visível
para todos os membros).

## O que o site faz

| Área | Funcionalidades |
|---|---|
| Entrada | Splash, onboarding, login e cadastro por e-mail, **login com Google**, recuperar senha, **convite por link** (`/?convite=CODIGO`) |
| Grupo | Criar/entrar por código; tela "criar ou entrar" para quem está sem grupo (corrige o usuário preso); sair do grupo; admin remove membro, muda papel, passa a administração, renomeia o grupo, **gera novo código** |
| Início | Gráficos de carga mental × trabalho físico por membro (RF07), **filtro de período** (7/30 dias/tudo) e "só ativas", aviso de desequilíbrio, tarefas por pessoa |
| Tarefas | Criar (**Descarregar Mente**), **editar**, **excluir**, busca e filtros (situação, quem executa, categoria), peso cognitivo, prazo com data/hora, **recorrência com frequência**, **comentários** e **histórico/log** de cada tarefa |
| Rodízio | Ao concluir uma recorrente, a próxima ocorrência já nasce com o executor de **menor carga** (só adultos; usa o histórico de 30 dias) e prazo calculado pela frequência |
| Agenda | Linha do tempo de antecipação: atrasadas, hoje, amanhã, 7 dias, adiante, sem prazo |
| Mural | Avisos, notas e **lista de compras com itens marcáveis** |
| Avisos (sino) | Atrasadas, vencendo hoje e **tarefas novas atribuídas a você**; lembrete 15 min antes do prazo para o executor (com o site aberto), com aviso do navegador opcional |
| Papéis | Criança/Dependente só vê e conclui o que executa, comenta e usa o mural; não cria/edita/exclui |

### Diferenças em relação ao app (de propósito)

- Tocar numa tarefa abre os detalhes; o status muda por botões (**Iniciar / Concluir / Reabrir**).
  Concluída não volta mais para Pendente por toque acidental.
- Prazo agora é `Timestamp` (+ `prazoComHora`); tarefas antigas em texto continuam sendo lidas.
- Escritas que mexem em vários documentos usam `writeBatch` (tudo ou nada).
- Os membros e as tarefas são lidos **uma vez só**, em tempo real, para todas as telas.
- Login com Apple foi removido (exige conta paga de desenvolvedor).
- Não há push para o celular de outra pessoa (exigiria Cloud Functions e o plano Blaze):
  os lembretes e avisos funcionam enquanto o site está aberto.

### Novas coleções/campos no Firestore

- `convites/{codigo}` = `{ grupoId, adminId, papel, createdAt }` — o `papel` do convite define o papel de quem entra
- `gruposFamiliares/{g}/config/convites` = `{ codigoAdulto, codigoDependente }` — só adultos leem
- `tarefas/{id}`: `dataPrazo` (Timestamp), `prazoComHora`, `frequencia`, `proximaGerada`
- `tarefas/{id}/comentarios/{id}` = `{ autorId, texto, createdAt }`
- `tarefas/{id}/historico/{id}` = `{ autorId, tipo, de?, para?, createdAt }`
- `muralAvisos/{id}.itens` = `[{ id, texto, feito }]` (lista de compras)
- `membros/{uid}.codigo` (código usado para entrar, exigido pelas regras novas)

## Estrutura

```
src/
  firebase.js          inicialização (lê o .env)
  lib/                 regras puras e testáveis: carga.js, datas.js, convite.js
  services/            auth, grupo, tarefas, mural, categorias (Firestore)
  context/             AppContext (login+perfil+grupo+membros+tarefas em tempo real), UiContext, SheetsContext
  hooks/               useAcoes (permissões), useLembretes (avisos)
  components/          Layout, TaskCard, TaskSheet, TaskDetail, Donut, Sino, Modal…
  pages/               Login, Signup, GrupoSetup, Dashboard, Tarefas, Agenda, Mural, Perfil…
  demo/                Firebase "de mentirinha" em memória (só no modo demo)
test/                  testes das regras de negócio (npm test)
```
