# Integrações

## WhatsApp da escola

Use uma instância privada dedicada do WAHA Core com a sessão `default`. O acesso ao WhatsApp Web depende do aparelho vinculado. Apenas usuários Master gerenciam a conexão em **Conversas**. O painel consulta o estado a cada 15 segundos e mostra um alerta se o WAHA falhar ou exigir nova leitura do QR. A tela de conversas busca atualizações a cada 10 segundos enquanto visível.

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

O servidor valida a assinatura HMAC-SHA512 do corpo bruto e o número da escola. Mensagens individuais são registradas uma vez por identificador externo. Mídias sem legenda recebem uma indicação de mídia. Os arquivos e as mensagens de grupos ficam fora do CRM. O botão Registrar mantém o registro interno. Responda pelo aplicativo do WhatsApp.

## Integrações futuras
- Google Agenda: OAuth 2.0, consentimento da escola, refresh token protegido, calendários selecionados, sincronização bidirecional, prevenção de conflitos e convites. Não marcar sincronizado antes da confirmação externa.
- IA (mês 2): scripts aprovados, encaminhamento humano e minimização de dados. Nenhuma chave no navegador.
