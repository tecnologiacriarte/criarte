# Roteiro de teste de atendimento da Criarte

Use uma base de testes para alterar matrículas, excluir registros e vincular aparelhos. Na [plataforma da escola](https://criarte-pi.vercel.app/), os registros podem afetar indicadores, vagas e lembretes reais. Use apenas dados fictícios e números de teste sob seu controle. Não desvincule o aparelho da escola.

Abra uma sessão Master e, em janela anônima, outra sessão Comercial com edição em Atendimento e Contatos e acesso ao Funil. Marque cada item somente depois de conferir o resultado.

## 1. Preparar uma turma e dois grupos

- [ ] **MVP-18** Em **Cadastros → Professoras**, cadastre uma professora de teste. Em **Turmas**, crie “TESTE Maternal”, faixa de 2 a 3 anos, período Tarde, capacidade 1 e selecione a professora. Confira 0 ocupadas e 1 vaga livre.
- [ ] **MVP-10** Em **Contatos e grupos → Grupos**, crie “TESTE Visita” e “TESTE Valores” com cores diferentes. Renomeie o primeiro para “TESTE Visitou” e confira a cor.

## 2. Receber e responder pelo WhatsApp

Se não houver WAHA conectado, crie um contato em **Contatos e grupos → Contatos → Novo contato** e siga a partir da seção 3. Deixe o recebimento automático e a entrega real como pendentes.

- [ ] **MVP-06** Em **Conversas**, o Master confere se o WhatsApp está **Conectado**. Se estiver indisponível, consulte a [configuração do WAHA](../backend/src/integrations/README.md). Use apenas uma sessão de teste para ler um novo QR.
- [ ] Com a tela visível, envie “Olá, gostaria de uma vaga” a partir de outro número ainda não cadastrado. Cronometre até aparecer. O limite é 10 segundos. Confira se a conversa ficou destacada no topo, acima de uma conversa já lida.
- [ ] **Ficha do contato** Confirme que a ficha surgiu com o telefone, tipo Lead e origem WhatsApp. Envie uma segunda mensagem do mesmo número e confira se há uma única ficha.
- [ ] **MVP-06** Responda nas duas sessões com textos diferentes usando **Enviar pelo WhatsApp**. Confira no celular a entrega de ambos e, na plataforma, o nome correto de cada atendente.
- [ ] Envie uma imagem JPG ou PNG e um PDF de até 5 MB cada. Abra os dois no celular. Grave uma nota interna com **Registrar** e confira que ela ficou somente na plataforma.
- [ ] Marque a conversa como lida e confira a atualização na outra sessão. Recarregue as páginas e confira o histórico.

## 3. Editar a ficha e organizar o atendimento

- [ ] Em **Conversas → Editar ficha**, informe “TESTE João Silva”, e-mail fictício, origem Instagram e observações. Salve e recarregue. Confira os dados, inclusive o telefone.
- [ ] Em **Novo contato**, tente cadastrar o mesmo telefone com DDD, alterando a máscara e o prefixo +55. O sistema deve recusar a duplicata. Use um número brasileiro para esse teste.
- [ ] **MVP-09** Altere Lead para Cliente. Abra **Histórico de tipo** e confira a alteração, a data, a hora e o usuário. Edite somente as observações e verifique que não surgiu outra troca de tipo.
- [ ] **MVP-10** Em **Editar grupos**, marque ambos. Desmarque um, confira que o outro permanece e marque novamente. Confira os dois no cadastro completo. Selecione uma etapa do funil disponível e anote qual.

## 4. Conferir crianças e vagas

- [ ] **MVP-08** Na ficha, clique em **Adicionar criança**. Confira que só aparecem as turmas de **Cadastros → Turmas**. Cadastre Lia com data de nascimento e “TESTE Maternal”. Antes de salvar, clique em **Adicionar criança** novamente e informe Caio, 7 meses e período Integral, sem selecionar turma. Clique em **Salvar ficha** e recarregue a página.
- [ ] Em uma base de teste sem turmas, confira se aparece “Nenhuma turma cadastrada” e salve uma edição da criança. Clique em **Editar crianças**, altere o nome e mantenha a ficha aberta. Cadastre uma turma em outra aba e volte à ficha. Confira se a turma aparece com as vagas e se o nome digitado foi mantido. Selecione a turma, salve e reabra a ficha para conferir o vínculo.
- [ ] Confira os dados de Caio e a idade calculada de Lia, Tarde e 1 vaga livre. Altere apenas a idade de Caio para 8 meses e salve. Confira que Lia permaneceu intacta. Remova apenas Caio pelo botão × e salve a ficha. Nenhuma dessas ações deve alterar a lista de alunos ou a ocupação da turma.
- [ ] **MVP-18** Em **Cadastros → Alunos**, cadastre um aluno fictício como Matriculado em “TESTE Maternal”. Confira **Sem vagas** em Turmas e na ficha de Lia. A outra sessão consulta atualizações a cada 4 segundos.
- [ ] Tente matricular um segundo aluno na mesma turma. O sistema deve bloquear a matrícula e manter apenas 1 aluno matriculado. Anote a mensagem exibida.
- [ ] Mude o primeiro aluno para **Saiu da escola**. Confira que voltou a aparecer 1 vaga livre. Matricule-o novamente, exclua apenas esse aluno de teste e confirme que a vaga voltou.

## 5. Buscar, filtrar e excluir um grupo

- [ ] **MVP-11** Em **Contatos e grupos → Contatos**, busque “joa” e depois os últimos quatro dígitos do telefone. Ambas as buscas devem localizar João.
- [ ] Combine origem Instagram, grupo “TESTE Visitou”, Clientes, “TESTE Maternal” e a etapa anotada. João deve aparecer. Troque apenas o tipo para Leads e confirme que ele desaparece. Volte para Clientes.
- [ ] Se houve troca de mensagens hoje, selecione **Último contato → Esta semana** e depois **Este mês**. João deve continuar visível. Em **Período personalizado**, selecione hoje nas duas datas. Depois escolha somente ontem e confirme que ele desaparece.
- [ ] Em **Sem contato**, confirme que uma ficha com apenas notas internas aparece. Clique em **Limpar filtros** e confira a lista completa.
- [ ] Clique na linha de João e confira se a conversa aberta corresponde ao telefone dele.
- [ ] **MVP-10** Exclua apenas “TESTE Visitou”. João, a conversa e o vínculo com “TESTE Valores” devem permanecer. Grupos com regras ou lembretes associados exigem revisão desses vínculos antes da exclusão.

## Registrar uma falha

Anote a tarefa, o perfil usado, o horário, a sequência de cliques, o resultado esperado e o observado. Oculte dados pessoais e códigos QR em capturas de tela.
