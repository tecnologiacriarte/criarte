<img src="frontend/public/logo-criarte.webp" alt="Criarte — do berçário à pré-escola" width="160">

# Criarte Gestão

Sistema de gestão da Escola Criarte para acompanhar as famílias, as matrículas e a rotina administrativa.

O projeto usa React, TypeScript e Vite no frontend, NestJS no backend e Prisma com PostgreSQL no banco. As duas aplicações ficam no mesmo repositório, com dependências gerenciadas por **npm workspaces**.

## Estado atual

O acesso exige login. A API aplica as permissões de CRM e Administrativo e salva as alterações no PostgreSQL. A agenda e o histórico de conversas são internos. WhatsApp e Google Agenda ainda dependem das integrações externas.

## Estrutura

```text
criarte-mvp/
├── frontend/          # Interface, estilos e imagens
├── backend/           # API, autenticação e Prisma
├── docs/              # Documentação e referências
├── compose.yaml       # PostgreSQL local
├── package.json       # Comandos gerais e workspaces
└── package-lock.json
```

## Início rápido

Requisitos: **Node.js 22 ou superior** e **npm**. Para executar o backend local, também é necessário PostgreSQL; o `compose.yaml` permite iniciá-lo pelo Docker Desktop.

Na raiz, execute no PowerShell ou no Git Bash:

```sh
npm install
```


Para iniciar o backend e testar a autenticação, siga a [configuração do backend](backend/README.md#configuração-local). Depois de preparar o banco e as variáveis de ambiente, `npm run dev` inicia as duas aplicações. Abra http://localhost:5173 e entre com a conta cadastrada. A API usa a base `http://localhost:3001/api`; confira seu funcionamento em [GET /api/health](http://localhost:3001/api/health).

## Configuração do ambiente

Os modelos estão em [frontend/.env.example](frontend/.env.example) e [backend/.env.example](backend/.env.example). Copie cada modelo para `.env` na mesma pasta e ajuste os valores locais.

| Parte | Variáveis principais |
| --- | --- |
| Frontend | `VITE_API_URL`: endereço da API; padrão `http://localhost:3001/api`. |
| Backend | `DATABASE_URL` e `DIRECT_URL`: conexão com o PostgreSQL; os exemplos usam `localhost:5433`. |
| Backend | `JWT_SECRET`: segredo aleatório com pelo menos 32 caracteres. |
| Backend | `ADMIN_EMAIL` e `ADMIN_PASSWORD`: gestor inicial; senha com pelo menos 12 caracteres. |

As instruções completas ficam nos READMEs do [frontend](frontend/README.md) e do [backend](backend/README.md). Os arquivos `.env` estão excluídos do Git.

## Comandos principais

Execute na raiz:

| Comando | Função |
| --- | --- |
| `npm run dev:frontend` | Iniciar somente o frontend. |
| `npm run dev:backend` | Iniciar somente o backend. |
| `npm run dev` | Iniciar as duas aplicações. |
| `npm run build` | Compilar frontend e backend. |
| `npm run build:frontend` / `npm run build:backend` | Compilar uma aplicação. |
| `npm run db:generate` | Gerar o Prisma Client. |
| `npm run db:migrate` | Criar e aplicar migrations de desenvolvimento. |
| `npm run db:seed` | Criar os registros iniciais no banco configurado. |

## Documentação e próximos passos

- [Frontend](frontend/README.md): execução, autenticação e identidade visual.
- [Backend](backend/README.md): configuração, banco, autenticação e rotas da API.
- [Git e GitHub](docs/GIT_GITHUB.md): configuração do repositório e envio das alterações.
- [Roadmap](docs/ROADMAP.md): funcionalidades e próximas entregas.
- [Integrações](backend/src/integrations/README.md): WhatsApp, Google Agenda e atendimento por IA.

As próximas integrações externas previstas são o WhatsApp e o Google Agenda.
