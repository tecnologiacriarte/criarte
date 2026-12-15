# Backend — Criarte Gestão

API em NestJS e TypeScript, com Prisma e PostgreSQL.

- `src/auth/`: autenticação e controle de acesso.
- `src/crm/`: contatos, etapas e grupos.
- `src/admin/`: turmas e produtos.
- `src/integrations/`: documentação das integrações futuras.
- `prisma/`: modelo do banco e dados iniciais.
- `.env.example`: exemplo de configuração do servidor.

Instale as dependências uma vez com `npm install` na raiz do projeto. Configure `backend/.env`, o PostgreSQL e o Prisma seguindo o README da raiz. Para iniciar a API pela raiz:

```powershell
npm run dev:backend
```

Dentro de `backend`, também é possível executar `npm run dev`. A API usa http://localhost:3001/api. Para compilar, execute `npm run build` nesta pasta ou `npm run build:backend` na raiz.

O `compose.yaml` permanece na raiz para preservar a configuração do banco local. As telas do demonstrador ainda precisam ser integradas à API.
