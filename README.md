<img src="frontend/public/logo-criarte.webp" alt="Criarte — do berçário à pré-escola" width="160">

# Criarte Gestão

Sistema de gestão da Escola Criarte, voltado ao relacionamento com as famílias, às matrículas e à rotina administrativa da escola.

O projeto está em desenvolvimento e reúne uma interface demonstrativa e uma API inicial em um único repositório.

## Estado atual

| Parte | O que está disponível |
| --- | --- |
| Frontend | Demonstração navegável com visão geral, agenda, conversas, funil de matrículas, contatos, lembretes, cadastros, contratos, vendas e permissões simuladas. |
| Backend | Autenticação JWT, controle de acesso por perfil, consulta de contatos, etapas, grupos, turmas e produtos, além da criação de contatos. |
| Banco de dados | Modelo inicial em Prisma, PostgreSQL local via Docker e script de criação do gestor, permissões e etapas do funil. |
| Integrações | WhatsApp, Google Agenda e atendimento por IA ainda não estão conectados. |

As telas da demonstração usam dados fictícios em memória, reiniciados ao atualizar a página ou sair da demonstração. O formulário de entrada consulta a API quando ela está disponível, mas ainda não abre uma área autenticada integrada às telas.

## Estrutura do projeto

```text
criarte-mvp/
├── frontend/
│   ├── public/             # Logo, favicon e arquivos públicos
│   ├── src/
│   │   ├── config/         # Marca e ícones
│   │   ├── demo/           # Telas e dados da demonstração
│   │   ├── styles/         # Paleta e estilos da interface
│   │   └── main.tsx        # Entrada da aplicação
│   ├── .env.example
│   └── package.json
├── backend/
│   ├── prisma/             # Modelo do banco e dados iniciais
│   ├── src/
│   │   ├── admin/          # Turmas e produtos
│   │   ├── auth/           # Autenticação e controle de acesso
│   │   ├── crm/            # Contatos, etapas e grupos
│   │   └── integrations/   # Documentação das integrações futuras
│   ├── .env.example
│   └── package.json
├── docs/                   # Referências e roadmap
├── compose.yaml            # PostgreSQL para desenvolvimento local
├── package.json            # Workspaces e comandos gerais
└── package-lock.json       # Versões das dependências
```

Frontend e backend têm seus próprios arquivos de configuração. O repositório usa **npm workspaces**: a instalação das dependências e os comandos gerais ficam na raiz. Cada parte pode ter seu próprio processo de build e deploy.

Documentação de cada área: [frontend](frontend/README.md) e [backend](backend/README.md).

## Tecnologias

| Área | Tecnologias |
| --- | --- |
| Interface | React 18, TypeScript e Vite |
| API | NestJS e TypeScript |
| Banco de dados | PostgreSQL 16 e Prisma |
| Autenticação | JWT e bcrypt |
| Desenvolvimento | npm workspaces e Docker Compose |

## Executar a demonstração

É necessário ter **Node.js 22 ou superior** e **npm** instalados. O banco e o Docker são necessários apenas para executar o backend local.

Na raiz do projeto, execute no PowerShell ou no Git Bash:

```sh
npm install
npm run dev:frontend
```

Abra [http://localhost:5173](http://localhost:5173) e clique em **Explorar demonstração**. A demonstração não exige login nem conexão com a API.

## Configurar o backend local

### 1. Preparar as variáveis de ambiente

Na primeira configuração, copie os exemplos para os arquivos `.env`. Se esses arquivos já existirem, edite a configuração existente.

No PowerShell, a partir da raiz:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

No Git Bash:

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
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
| `frontend/.env` | `VITE_API_URL` | Endereço da API; padrão `http://localhost:3001/api`. |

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

## Comandos disponíveis

Execute os comandos abaixo na raiz do projeto:

| Comando | Função |
| --- | --- |
| `npm run dev:frontend` | Iniciar somente o frontend. |
| `npm run dev:backend` | Iniciar somente o backend. |
| `npm run dev` | Iniciar frontend e backend. |
| `npm run build:frontend` | Verificar o TypeScript e gerar `frontend/dist`. |
| `npm run build:backend` | Gerar o Prisma Client e compilar a API em `backend/dist`. |
| `npm run build` | Executar os dois builds. |
| `npm run db:generate` | Gerar o Prisma Client. |
| `npm run db:migrate` | Criar e aplicar migrations no ambiente de desenvolvimento. |
| `npm run db:seed` | Criar os registros iniciais no banco configurado. |

Os comandos `dev:web` e `dev:api` continuam disponíveis como aliases de `dev:frontend` e `dev:backend`.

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

## Identidade visual

A interface usa a logo original da Criarte, com azul nas ações principais e vermelho, laranja e verde nos detalhes da navegação e dos indicadores.

- [Logo](frontend/public/logo-criarte.webp) e [favicon](frontend/public/favicon.png).
- [Configuração da marca](frontend/src/config/brand.ts).
- [Paleta de cores](frontend/src/styles/theme.css).
- [Estilos da interface](frontend/src/styles/workspace.css) e [estruturas do demonstrador](frontend/src/styles/prototype.css).
- [Arquivo original em Illustrator](docs/CriArte.ai) e [protótipo de referência](docs/prototipo-original.html).

## Git e GitHub

Frontend e backend ficam no mesmo repositório. A pasta `node_modules`, os arquivos de build, os arquivos `.env` e os artefatos locais de revisão visual estão excluídos pelo `.gitignore`.

Para o primeiro envio, crie um repositório vazio no GitHub em uma conta ou organização à qual você tenha acesso. Copie o endereço HTTPS informado na página do repositório.

Confira o endereço configurado localmente:

```sh
git remote -v
```

Se o `origin` já existir e precisar ser corrigido, substitua o endereço de exemplo pela URL copiada:

```sh
git remote set-url origin https://github.com/USUARIO_OU_ORGANIZACAO/criarte.git
```

Se ainda não houver `origin`, use `git remote add origin` com essa URL. Com as alterações registradas em um commit na branch `main`, envie:

```sh
git push -u origin main
```

Se aparecer `Repository not found`, confirme se o repositório existe no endereço configurado e se a conta autenticada no Git tem acesso a ele. Configurar o `origin` localmente não cria o repositório no GitHub. Consulte a [documentação do GitHub sobre esse erro](https://docs.github.com/en/repositories/creating-and-managing-repositories/troubleshooting-cloning-errors#error-repository-not-found).

## Próximas etapas

- Conectar as telas à API e persistir os dados da interface.
- Completar os cadastros e a gestão de usuários e permissões.
- Validar migrations, autenticação e fluxos completos com o banco.
- Implementar WhatsApp, sincronização com Google Agenda e lembretes automáticos.
- Revisar o modelo de contrato e implementar os demais módulos planejados.
- Concluir recuperação de senha, limites de requisições, auditoria e validação de deploy.

Os builds do frontend e do backend foram validados. A operação completa com banco, serviços externos e infraestrutura de produção ainda precisa ser validada.

Planejamento detalhado: [roadmap](docs/ROADMAP.md). Integrações planejadas: [documentação do backend](backend/src/integrations/README.md).
