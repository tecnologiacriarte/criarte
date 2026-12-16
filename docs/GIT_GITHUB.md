# Git e GitHub — Criarte Gestão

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

[Voltar ao README principal](../README.md).
