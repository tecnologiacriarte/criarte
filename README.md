# Criarte Gestão — base de desenvolvimento

Monorepo npm com React/Vite, NestJS, Prisma/PostgreSQL. O HTML recebido foi reaproveitado como adaptador demonstrativo dentro do React, não convertido integralmente em componentes React. A API inicial é independente do demonstrador. Não usar dados reais de alunos até concluir controle de acesso, privacidade, validação e testes.

## Organização das pastas

```text
criarte-mvp/
├── frontend/       # Interface, estilos, imagens e demonstração em React/Vite
├── backend/        # API NestJS, autenticação e banco de dados com Prisma
├── docs/           # Referências, logo original em Illustrator e roadmap
├── compose.yaml    # PostgreSQL local
├── package.json    # Comandos para executar cada parte ou ambas
└── package-lock.json
```

Frontend e backend têm seus próprios `package.json` e arquivos de configuração. A instalação das dependências é compartilhada por npm workspaces: execute `npm install` na raiz. Os arquivos `.env` ficam dentro da pasta correspondente.

## Rodar no Windows (PowerShell)
Pré-requisitos: Node.js 22+, npm, Docker Desktop e VS Code.

```powershell
npm install
npm run dev:frontend
```
Abra http://localhost:5173 e clique em **Explorar demonstração**. Não precisa do banco para navegar. Os dados do demo reiniciam ao atualizar ou ao sair da demonstração.

Use `npm run dev:backend` para executar somente a API ou `npm run dev` para iniciar as duas partes. Os comandos antigos `dev:web` e `dev:api` continuam disponíveis.

Para gerar as versões de produção, use `npm run build:frontend`, `npm run build:backend` ou `npm run build` para ambas.

## Rodar a API
Na raiz:
```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
docker compose up -d
```
Edite `backend/.env`: preencha JWT_SECRET (valor aleatório de 32+ caracteres) e ADMIN_PASSWORD (12+ caracteres). Para gerar segredo: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
```powershell
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```
Caso o encaminhamento do nome da migration pelo npm não funcione, rode `npm exec -w backend -- prisma migrate dev --name init`.
API: http://localhost:3001/api/health. Use ADMIN_EMAIL e ADMIN_PASSWORD no formulário para testar autenticação. O login não abre uma interface de produção: ela ainda será implementada. O demonstrador não exige login.

## Identidade visual
- `frontend/public/logo-criarte.webp`: imagem original enviada pela escola.
- `frontend/public/favicon.png`: símbolo recortado da marca para a aba do navegador.
- `docs/CriArte.ai`: arquivo Illustrator original preservado.
- `frontend/src/config/brand.ts`: nome e caminho do logo.
- `frontend/src/styles/theme.css`: azul, vermelho, laranja e verde amostrados da imagem enviada; variantes escuras para contraste.
- `frontend/src/styles/prototype.css`: estruturas das telas do demonstrador e do contrato.
- `frontend/src/styles/workspace.css`: identidade da entrada e da gestão, navegação responsiva, componentes e estados de interação.
- `frontend/src/demo/overview.js`: visão geral com agenda, prioridades, matrículas e ocupação das turmas, usando os dados do demonstrador.
- `docs/prototipo-original.html`: referência original mantida sem alterações.

## API inicial
- GET /api/health
- POST /api/auth/login `{email,password}`
- GET /api/auth/me (Bearer JWT)
- GET/POST /api/crm/contacts (POST: name, phone opcional, kind LEAD/CLIENTE opcional)
- GET /api/crm/stages e /api/crm/groups
- GET /api/admin/classrooms e /api/admin/products
Rotas protegidas validam o usuário ativo no banco e permissões atuais por módulo. CRUD de usuários, rate limiting, recuperação de senha, auditoria, testes e integração das telas ainda pendentes.

## Supabase e Railway
Use as URLs de conexão PostgreSQL fornecidas pelo Supabase no servidor (DATABASE_URL e DIRECT_URL). Nunca publique `.env`. Para Railway configure o build na raiz do monorepo com `npm ci`, `npm run build:backend`, start `npm run start -w backend` e execute migrations revisadas com `npm exec -w backend -- prisma migrate deploy`. Configuração de deploy ainda não validada. Não misture Supabase Auth com JWT próprio sem decidir estratégia; esta base usa JWT próprio.

## Limitações
Telas originais usam datas e métricas de exemplo, permissões simuladas, agenda e mensagens locais. Modelo de contrato é provisório. Não há envio WhatsApp, sincronização Google, automação de lembretes, IA ou persistência das telas. O schema é inicial e requer migrations e revisão. Os builds do frontend e do backend foram validados; a integração ponta a ponta com o banco e os serviços externos ainda está pendente. Veja docs/ROADMAP.md.
