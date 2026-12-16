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
