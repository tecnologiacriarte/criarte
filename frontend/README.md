# Frontend — Criarte Gestão

Interface em React, TypeScript e Vite.

- `src/`: telas, estilos, configuração da marca e cliente da API.
- `public/`: logo, favicon e arquivos públicos.
- `.env.example`: exemplo de configuração da URL da API.
- `dist/`: saída gerada pelo build.

## Executar

Instale as dependências uma vez na raiz do projeto:

```sh
npm install
npm run dev:frontend
```

Abra [http://localhost:5173](http://localhost:5173) e entre com uma conta ativa.

Dentro de `frontend`, também é possível executar `npm run dev`. Para compilar, execute `npm run build:frontend` na raiz ou `npm run build` nesta pasta. A saída fica em `frontend/dist`.

O comando `npm run dev:web` continua disponível na raiz como alias de `dev:frontend`.

## Configuração da API

O frontend usa `VITE_API_URL` para definir o endereço da API. Na primeira configuração, a partir da raiz, copie o exemplo para `.env`; se o arquivo já existir, edite o existente.

No PowerShell:

```powershell
Copy-Item frontend/.env.example frontend/.env
```

No Git Bash:

```sh
cp frontend/.env.example frontend/.env
```

O valor local é `VITE_API_URL=http://localhost:3001/api`. Esse também é o endereço usado pela interface quando a variável não está definida. Reinicie o Vite depois de alterar o `.env`.

## Publicar na Vercel

A configuração está em [`vercel.json`](../vercel.json), na raiz do repositório. Ela instala as dependências do frontend e da raiz, compila apenas o frontend e publica `frontend/dist`.

1. Envie as alterações para o GitHub.
2. Entre em [vercel.com/new](https://vercel.com/new), conecte o GitHub e importe `tecnologiacriarte/criarte`.
3. Mantenha **Root Directory** na raiz (`./`). Não selecione `frontend`, pois a configuração usa caminhos relativos à raiz.
4. Confira as configurações e clique em **Deploy**:

| Campo | Valor |
| --- | --- |
| Framework Preset | `Vite` |
| Root Directory | `./` |
| Install Command | `npm ci --workspace=frontend --include-workspace-root` |
| Build Command | `npm run build:frontend` |
| Output Directory | `frontend/dist` |

Esses comandos já estão definidos no `vercel.json`; normalmente não é necessário sobrescrevê-los no painel. Veja a [documentação de configuração da Vercel](https://vercel.com/docs/project-configuration).

Configure VITE_API_URL com o endereço HTTPS do backend incluindo /api. Defina WEB_ORIGIN no backend com a origem pública do site sem barra final.

## Autenticação

O login abre a área da escola com os dados e permissões de GET /workspace. A sessão dura uma hora e fica na aba do navegador. O botão Sair limpa a sessão. Cada gravação usa POST /workspace/:resource e atualiza a consulta. Consulte a [documentação do backend](../backend/README.md) para criar o gestor inicial.

## Identidade visual

A interface usa a logo original da Criarte, com azul nas ações principais e vermelho, laranja e verde nos detalhes da navegação e dos indicadores.

O botão de tema na entrada e no cabeçalho alterna entre os modos claro e escuro. A primeira visita acompanha a preferência do sistema; a escolha fica salva no navegador e é aplicada antes de a interface carregar.

- [Logo](public/logo-criarte.webp) e [favicon](public/favicon.png).
- [Configuração da marca](src/config/brand.ts).
- [Paleta de cores](src/styles/theme.css).
- [Estilos da interface](src/styles/workspace.css) e [estilos básicos](src/styles/prototype.css).
- [Arquivo original em Illustrator](../docs/CriArte.ai) e [protótipo de referência](../docs/prototipo-original.html).

[Voltar ao README principal](../README.md).
