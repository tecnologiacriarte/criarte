# Backend — Criarte Gestão

API em NestJS e TypeScript, com Prisma e PostgreSQL.

## Produção no Railway

O serviço `api` usa o `Dockerfile` da raiz. A cada inicialização ele aplica
as migrações pendentes e executa o seed antes de iniciar o NestJS. O seed
preserva a senha de um gestor que já existe.

- Configure `DATABASE_URL` e `DIRECT_URL` com `${{Postgres.DATABASE_URL}}`.
- Use um `JWT_SECRET` aleatório de pelo menos 32 caracteres. Defina
  `ADMIN_EMAIL` e `ADMIN_PASSWORD` (12 caracteres ou mais) no Railway.
- Use `WEB_ORIGIN=https://criarte-pi.vercel.app` sem barra final e
  `PORT=3001` para o domínio atual.
- Na Vercel, configure `VITE_API_URL=https://api-production-a8347014.up.railway.app/api`
  no ambiente Production e publique novamente para o Vite incorporar a URL.

Para publicar alterações a partir da raiz, confira a conta com `railway whoami`
e o projeto `criarte-mvp` com `railway status`. Execute `railway up -s api`.
Confira `/api/health` e teste o login para validar o acesso às tabelas.

- `src/auth/`: autenticação e controle de acesso.
- `src/crm/`: contatos, etapas e grupos.
- `src/admin/`: turmas e produtos.
- `src/integrations/`: documentação das integrações futuras.
- `prisma/`: modelo do banco e dados iniciais.
- `.env.example`: exemplo de configuração do servidor.

## Instalação

Todas as instruções abaixo usam a raiz do repositório como diretório de trabalho. Instale as dependências compartilhadas:

```sh
npm install
```

É necessário Node.js 22 ou superior, npm e PostgreSQL. Para usar o banco local do `compose.yaml`, mantenha o Docker Desktop em execução.

## Configuração local

### 1. Preparar as variáveis de ambiente

Na primeira configuração, copie os exemplos para os arquivos `.env`. Se esses arquivos já existirem, edite a configuração existente.

No PowerShell, a partir da raiz:

```powershell
Copy-Item backend/.env.example backend/.env
```

No Git Bash:

```sh
cp backend/.env.example backend/.env
```

Principais variáveis:

| Arquivo | Variável | Configuração |
| --- | --- | --- |
| `backend/.env` | `DATABASE_URL` e `DIRECT_URL` | Os exemplos apontam para o PostgreSQL local na porta `5433`. |
| `backend/.env` | `JWT_SECRET` | Preencher com um segredo aleatório de pelo menos 32 caracteres. |
| `backend/.env` | `ADMIN_EMAIL` | E-mail do gestor criado pelo script de dados iniciais. |
| `backend/.env` | `ADMIN_PASSWORD` | Definir uma senha de pelo menos 12 caracteres para esse gestor. |
| `backend/.env` | `PORT` | Porta da API; padrão `3001`. |
| `backend/.env` | `WEB_ORIGIN` | Origem permitida para a interface; padrão `http://localhost:5173`. |

Para gerar um valor para `JWT_SECRET`:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

As variáveis de WhatsApp e Google presentes no exemplo estão reservadas para integrações futuras e podem permanecer vazias no desenvolvimento atual. Os arquivos `.env` são locais e estão excluídos do Git pelo `.gitignore`.

### 2. Iniciar o banco

Com o Docker Desktop em execução, rode na raiz:

```sh
docker compose up -d
docker compose ps
```

Aguarde o serviço `db` ficar saudável antes de executar as migrations. O PostgreSQL fica disponível em `localhost:5433`, com volume persistente gerenciado pelo Docker.

### 3. Preparar o Prisma e iniciar o sistema

Depois de instalar as dependências e configurar `backend/.env`, execute na raiz:

```sh
npm run db:generate
npm exec -w backend -- prisma migrate dev --name init
npm run db:seed
npm run dev
```

O seed inicializa o banco vazio com o gestor, as permissões dos perfis Comercial e Secretaria e as etapas do funil.

O comando `npm run dev` inicia frontend e backend. Para executar somente a API, use `npm run dev:backend`.

- Interface: [http://localhost:5173](http://localhost:5173).
- Verificação da API: [http://localhost:3001/api/health](http://localhost:3001/api/health).

Use `ADMIN_EMAIL` e `ADMIN_PASSWORD` no formulário de entrada para testar a autenticação da API. A integração das demais telas ainda está pendente.

A URL usada pela interface pode ser ajustada em `frontend/.env`; consulte a [documentação do frontend](../frontend/README.md#configuração-da-api).

## Execução e build

Na raiz, `npm run dev:backend` inicia somente a API e `npm run dev` inicia as duas aplicações. Dentro de `backend`, também é possível executar `npm run dev`.

O comando `npm run dev:api` continua disponível na raiz como alias de `dev:backend`.

Para compilar a API pela raiz:

```sh
npm run build:backend
```

O comando gera o Prisma Client e compila o NestJS em `backend/dist`. Para iniciar o código compilado com o ambiente configurado, use `npm run start -w backend`.

## Rotas da API

| Método | Rota | Acesso |
| --- | --- | --- |
| `GET` | `/api/health` | Público. |
| `POST` | `/api/auth/forgot-password` | Público. Recebe `email`. |
| `POST` | `/api/auth/reset-password` | Público. Recebe `email`, `code` de seis dígitos como texto e `password`. |
| `POST` | `/api/auth/login` | Público; recebe `email` e `password`. |
| `GET` | `/api/auth/me` | Autenticado. |
| `GET` | `/api/crm/contacts` | Consulta em Contatos. |
| `POST` | `/api/crm/contacts` | Edição em Contatos. |
| `GET` | `/api/crm/stages` | Consulta no Funil. |
| `GET` | `/api/crm/groups` | Consulta em Contatos. |
| `GET` | `/api/admin/classrooms` | Consulta em Cadastros. |
| `GET` | `/api/admin/products` | Consulta em Cadastros. |

O login retorna `accessToken` e os dados do usuário. As chamadas autenticadas usam o cabeçalho `Authorization: Bearer <accessToken>`. O servidor verifica se o usuário está ativo e consulta as permissões atuais no banco.

Na criação de contatos, o corpo aceita `name`, `phone` opcional e `kind` opcional (`LEAD` ou `CLIENTE`).

## Recuperação por e-mail

O remetente é `tecnologiacriarte@gmail.com`. A integração usa a API do Gmail com acesso de envio e confirmação de identidade, sem permissão para ler a caixa de entrada.

1. Selecione o projeto da escola no Google Cloud e [ative a Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com).
2. Configure a [tela de consentimento](https://console.cloud.google.com/auth/overview) com público externo. Em teste, adicione a conta da escola aos usuários de teste. Configure os escopos `openid`, `email` e `https://www.googleapis.com/auth/gmail.send`.
3. Em [Clientes](https://console.cloud.google.com/auth/clients), crie um cliente OAuth para computador. Salve o JSON fora do repositório.
4. Na raiz do projeto, confirme a conta e o projeto da escola com `railway status`. Execute `node scripts/autorizar-gmail.mjs "caminho-do-arquivo.json"` e autorize a conta da Criarte no navegador. O script grava `GMAIL_OAUTH_JSON` no serviço `api` de produção usando a entrada padrão da CLI. Mantenha esse valor fora do frontend e do Git.
5. Aguarde a atualização do serviço e teste a entrega pela opção **Esqueceu sua senha?**. Se o app externo estiver em teste, a autorização de envio expira em sete dias. Para uso contínuo, ajuste o status de publicação no Google, siga as exigências de verificação aplicáveis e autorize novamente. Consulte a [documentação de expiração do Google](https://developers.google.com/identity/protocols/oauth2#expiration).

Sem configuração a rota de solicitação responde com HTTP 503. Com o Gmail configurado, HTTP 202 indica recebimento do pedido. Confira a entrega na caixa de destino e consulte os logs do Railway em caso de erro. A resposta é igual para contas desconhecidas e ativas.

O código dura dez minutos, admite cinco tentativas e perde a validade após a troca ou um novo envio. O servidor permite um envio por minuto e cinco por hora por conta. A senha precisa ter pelo menos 12 caracteres e até 72 bytes. Depois da troca, os tokens anteriores são rejeitados nas próximas requisições. A variável `ADMIN_PASSWORD` serve para a inicialização e não acompanha as trocas de senha.

## Equipe e convites

Somente a conta ativa com perfil `GESTOR` e e-mail definido em `ADMIN_EMAIL` recebe as listas de usuários e permissões e pode alterá-las. A diretora não pode desativar a própria conta.

Em **Usuários e permissões**, escolha **Editar** ou **Novo usuário**. Selecione um perfil, ajuste os níveis por área e salve. As alterações de acesso encerram a sessão anterior do usuário. A migração mantém os níveis anteriores de CRM e Administrativo para contas existentes. Para aplicar os novos padrões a uma delas, use **Restaurar padrão do perfil** e salve.

| Área | Comercial | Secretaria | Visualização |
| --- | --- | --- | --- |
| Atendimento (Conversas e Lembretes) | Editar | Editar | Só ver |
| Contatos | Editar | Só ver | Só ver |
| Funil | Editar | Sem acesso | Só ver |
| Agenda | Editar | Editar | Só ver |
| Cadastros | Sem acesso | Editar | Só ver |
| Vendas e contratos | Sem acesso | Editar | Só ver |
| Dashboard | Só ver | Só ver | Só ver |

O Dashboard exibe apenas indicadores das áreas permitidas. Editar permite salvar uma anotação pessoal. Campos de seleção em áreas autorizadas podem exibir os nomes de contatos, alunos e produtos necessários aos registros, sem liberar a ficha completa. Mover um contato entre etapas exige edição no Funil.

Ao criar uma conta ativa ou trocar o e-mail, o sistema envia um link de uso único válido por 24 horas. `WEB_ORIGIN` deve apontar para a URL pública do frontend. O frontend extrai o convite do fragmento da URL e envia `token` e `password` para `POST /api/auth/accept-invitation`. O reenvio invalida o link anterior. Uma falha de envio mantém o cadastro pendente para nova tentativa.

A desativação preserva os registros e revoga as sessões. As novas mensagens registram o identificador e o nome do atendente no momento do registro. Mensagens anteriores à migração permanecem sem autor quando essa informação é desconhecida.

Depois do build, rode `node --test backend/test/invitations.test.cjs` com `TEST_DATABASE_URL` apontando para um banco de testes com as migrações aplicadas. O teste usa um remetente simulado.

## Estado de desenvolvimento

O frontend usa `GET /api/workspace` para carregar os registros permitidos e `POST /api/workspace/:resource` para salvar alterações. O acesso a usuários e permissões é exclusivo da gestão. A API calcula o preço da venda a partir do produto e verifica a capacidade da turma ao matricular.

A agenda e os registros de atendimento são internos. Os limites gerais de requisições, a paginação e a auditoria ainda precisam ser implementados.

O `compose.yaml` permanece na raiz para preservar a configuração do banco local. Consulte o [roadmap](../docs/ROADMAP.md) e as [integrações planejadas](src/integrations/README.md).

[Voltar ao README principal](../README.md).
