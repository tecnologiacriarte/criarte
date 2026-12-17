# Frontend — Criarte Gestão

Interface em React, TypeScript e Vite.

- `src/`: telas, estilos, configuração da marca e demonstrador.
- `public/`: logo, favicon e arquivos públicos.
- `.env.example`: exemplo de configuração da URL da API.
- `dist/`: saída gerada pelo build.

## Executar

Instale as dependências uma vez na raiz do projeto:

```sh
npm install
npm run dev:frontend
```

Abra [http://localhost:5173](http://localhost:5173) e clique em **Explorar demonstração**.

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

Para publicar a demonstração, não é necessário cadastrar variáveis de ambiente. Depois do deploy, abra a URL gerada e clique em **Explorar demonstração**.

Para testar o login com uma API publicada, configure `VITE_API_URL` na Vercel com a URL HTTPS do backend, incluindo `/api`, e faça um novo deploy. O backend deve permitir a origem do frontend no CORS. Publicar este frontend não publica o backend; a área integrada à API continua em desenvolvimento.

## Demonstração e autenticação

A demonstração reúne visão geral, agenda, conversas, funil de matrículas, contatos, lembretes, cadastros, contratos, vendas e permissões simuladas. Ela usa dados fictícios em memória, reiniciados ao atualizar a página ou sair.

O demonstrador foi adaptado do protótipo original e montado dentro do React. A conversão integral das telas em componentes React e a integração com a API ainda estão pendentes.

O formulário de entrada consulta a API quando ela está disponível, mas ainda não abre uma área autenticada integrada às telas. Para preparar o servidor e o gestor inicial, consulte a [documentação do backend](../backend/README.md).

## Identidade visual

A interface usa a logo original da Criarte, com azul nas ações principais e vermelho, laranja e verde nos detalhes da navegação e dos indicadores.

O botão de tema na entrada e no cabeçalho alterna entre os modos claro e escuro. A primeira visita acompanha a preferência do sistema; a escolha fica salva no navegador e é aplicada antes de a interface carregar.

- [Logo](public/logo-criarte.webp) e [favicon](public/favicon.png).
- [Configuração da marca](src/config/brand.ts).
- [Paleta de cores](src/styles/theme.css).
- [Estilos da interface](src/styles/workspace.css) e [estruturas do demonstrador](src/styles/prototype.css).
- [Arquivo original em Illustrator](../docs/CriArte.ai) e [protótipo de referência](../docs/prototipo-original.html).

[Voltar ao README principal](../README.md).
