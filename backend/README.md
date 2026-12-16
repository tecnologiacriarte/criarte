# Backend — Criarte Gestão

API em NestJS e TypeScript, com Prisma e PostgreSQL.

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

O seed cria o gestor inicial, as permissões dos perfis Comercial e Secretaria e as etapas do funil. Ele não copia os dados fictícios da interface para o banco.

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
| `POST` | `/api/auth/login` | Público; recebe `email` e `password`. |
| `GET` | `/api/auth/me` | Autenticado. |
| `GET` | `/api/crm/contacts` | Permissão de consulta no CRM. |
| `POST` | `/api/crm/contacts` | Permissão de edição no CRM. |
| `GET` | `/api/crm/stages` | Permissão de consulta no CRM. |
| `GET` | `/api/crm/groups` | Permissão de consulta no CRM. |
| `GET` | `/api/admin/classrooms` | Permissão de consulta no Administrativo. |
| `GET` | `/api/admin/products` | Permissão de consulta no Administrativo. |

O login retorna `accessToken` e os dados do usuário. As chamadas autenticadas usam o cabeçalho `Authorization: Bearer <accessToken>`. O servidor verifica se o usuário está ativo e consulta as permissões atuais no banco.

Na criação de contatos, o corpo aceita `name`, `phone` opcional e `kind` opcional (`LEAD` ou `CLIENTE`).

## Estado de desenvolvimento

As rotas iniciais estão implementadas, e o build foi validado. A integração com as telas, a validação completa dos fluxos com banco e os serviços externos ainda estão pendentes.

A gestão completa de usuários e permissões, a recuperação de senha, os limites de requisições e a auditoria ainda precisam ser implementados.

O `compose.yaml` permanece na raiz para preservar a configuração do banco local. Consulte o [roadmap](../docs/ROADMAP.md) e as [integrações planejadas](src/integrations/README.md).

[Voltar ao README principal](../README.md).
