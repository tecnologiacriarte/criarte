# Integrações

## WhatsApp da escola

Use uma instância privada dedicada do WAHA com a sessão `default` e suporte a [sendText, sendImage e sendFile](https://waha.devlike.pro/docs/how-to/send-messages/). O acesso ao WhatsApp Web depende do aparelho vinculado. Apenas usuários Master gerenciam a conexão em **Conversas**. O painel consulta o estado a cada 15 segundos e mostra um alerta se o WAHA falhar ou exigir nova leitura do QR. A tela de conversas busca atualizações a cada 4 segundos enquanto visível.

| Configuração na API | Configuração no serviço WAHA |
| --- | --- |
| WAHA_URL | URL interna sem /api, como http://waha.railway.internal:3000 |
| WAHA_API_KEY | Mesmo valor em WAHA_API_KEY |
| WAHA_WEBHOOK_SECRET | Mesmo valor em WHATSAPP_HOOK_HMAC_KEY |

Gere segredos diferentes para acesso à API e assinatura de eventos. Guarde-os nas variáveis dos serviços. Não registre o QR, mensagens ou credenciais nos logs. Monte um volume persistente em `/app/.sessions`. Configure o WAHA com as seguintes variáveis, substituindo o domínio da API.

```dotenv
PORT=3000
WHATSAPP_API_PORT=3000
WHATSAPP_DEFAULT_ENGINE=GOWS
WAHA_PRINT_QR=false
WAHA_DASHBOARD_ENABLED=false
WHATSAPP_SWAGGER_ENABLED=false
WHATSAPP_DOWNLOAD_MEDIA=false
WHATSAPP_HOOK_URL=https://dominio-da-api/api/whatsapp/webhook
WHATSAPP_HOOK_EVENTS=message
WHATSAPP_HOOK_RETRIES_POLICY=linear
WHATSAPP_HOOK_RETRIES_DELAY_SECONDS=3
WHATSAPP_HOOK_RETRIES_ATTEMPTS=5
```

Para testar, cadastre o número com DDD, leia o QR em **Aparelhos conectados** no celular da escola e aguarde **Conectado**. Envie um texto de outra conta, confira a conversa e recarregue a página para confirmar a persistência. Em ambiente de teste, desvincule o aparelho e confirme o aviso. Vincule novamente para retomar o recebimento.

O servidor valida a assinatura HMAC-SHA512 do corpo bruto e o número da escola. Mensagens individuais são registradas uma vez por identificador externo. Mídias recebidas sem legenda recebem uma indicação de mídia. As mensagens de grupos ficam fora do CRM.

Quem tem permissão de edição em Atendimento pode responder pelo número compartilhado. O botão **Enviar pelo WhatsApp** aceita texto ou um JPG, PNG ou PDF de até 5 MB, com legenda opcional. A API envia o anexo em base64 ao WAHA. Ajuste os limites do proxy para aceitar esse volume. O histórico guarda nome do arquivo, legenda e autoria, sem reter o binário. O botão **Registrar** grava apenas no histórico interno.

Com duas contas da equipe, confira se uma mensagem de teste chega em até 10 segundos e sobe na lista de ambas. Responda com texto, imagem e PDF. Verifique a autoria na outra sessão e a entrega no celular de teste. O identificador retornado pelo WAHA confirma a aceitação do envio. Em caso de falha ou demora, confira o aparelho antes de repetir.

## Integrações futuras
- Google Agenda: OAuth 2.0, consentimento da escola, refresh token protegido, calendários selecionados, sincronização bidirecional, prevenção de conflitos e convites. Não marcar sincronizado antes da confirmação externa.
- IA (mês 2): scripts aprovados, encaminhamento humano e minimização de dados. Nenhuma chave no navegador.
