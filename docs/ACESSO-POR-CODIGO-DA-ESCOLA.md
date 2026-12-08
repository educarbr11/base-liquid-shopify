# Acesso à loja por código da escola

A loja (`escolasprivadas.dogomaker.com`) só pode ser vista por quem informar um **código de escola** válido no
DoGo Escolas. Não há login: página de acesso → código → loja.

Este tema **não** implementa o bloqueio. Ele é feito na borda pelo Worker
[`loja-gate`](https://github.com/educarbr11/loja-gate) (Cloudflare), que fica na frente da Shopify. O tema só
participa no carrinho, descrito abaixo.

## Sistemas envolvidos

| Sistema | Papel | Onde |
|---|---|---|
| **loja-gate** (Cloudflare Worker) | Mostra a página de acesso, valida o código, cria a sessão (cookie `dogo_acesso`) | repositório `educarbr11/loja-gate`; documentação completa em `docs/CONFIGURACAO-E-INTEGRACOES.md` lá |
| **DoGo Escolas** | Fonte da verdade dos códigos (escola + campanha + cupom nativo) | repositório `dogo-escolas`, `escolas.dogomaker.com` |
| **App proxy da Shopify** | Expõe `/apps/dogo-escolas/coupon` na loja e assina a chamada ao DoGo Escolas | configurado no app "DoGo Escolas" |
| **Este tema** | Campo "cupom da escola" no carrinho e gravação de `cart.attributes` | `snippets/school-coupon.liquid`, `snippets/cart-codes.liquid`, `assets/carrinho.js`, `assets/cupom-desconto.js` |
| **Cloudflare** | Rota do Worker e regra de limite de requisições | zona `dogomaker.com` |

## O que o tema faz

- Mostra, no carrinho, os campos separados **cupom da escola** e **cupom de desconto**.
- Valida o código da escola em `GET /apps/dogo-escolas/coupon?code=…` e grava no carrinho
  `dogo_school_code`, `dogo_school_id` e `dogo_campaign_id` (via `/cart/update.js`).
- O Worker grava os mesmos três atributos quando a pessoa entra com o código, então o carrinho já abre identificado.
- Opção do tema: **Mostrar cupom da escola** (`cart_show_school_coupon`).

> Com o portão ligado, `/cart.js`, `/cart/*.js` e o proxy só funcionam para quem já entrou com um código. Não crie
> funções do tema que dependam de endpoints públicos da Shopify para visitantes sem sessão.

## Como ativar o login por código

Estado inicial (já feito em 2026-12-08): Worker publicado **desligado**, rota criada, segredos criados, regra de
limite de requisições criada.

1. **Ter um código válido.** No DoGo Escolas (Campanhas → Gerenciar cupom), crie escola, campanha e o **cupom
   nativo** da campanha, e deixe a campanha ativa, com retirada confirmada. Sem cupom nativo ativo o código é
   recusado. Teste:
   `curl "https://escolasprivadas.dogomaker.com/apps/dogo-escolas/coupon?code=<CODIGO>"` → deve trazer `"valid": true`.
2. **Revisar** o texto da página de acesso (`loja-gate/src/landing.ts`) e a validação jurídica.
3. **Ligar:** no repositório `loja-gate`, altere `GATE_ENABLED = "true"` em `wrangler.toml` e rode
   `npx wrangler deploy` (ou ative a variável no painel da Cloudflare: Workers → loja-gate → Settings → Variables).
4. **Conferir:** `SMOKE_CODE=<codigo> npm run smoke` (no `loja-gate`) e teste manual em janela anônima, incluindo
   adicionar ao carrinho e ir ao checkout.

Para desligar em emergência: `GATE_ENABLED = "false"` + deploy (a loja volta a ser pública na hora).

## Acesso da equipe e do editor do tema

Abra `https://escolasprivadas.dogomaker.com/acesso-equipe?token=<STAFF_TOKEN>` (vale 12 h). O token está nos segredos
do Worker; guarde-o num gerenciador de senhas. Sem essa sessão, o editor de temas da Shopify pode mostrar a página de
acesso em vez da loja.

## Rotinas

| Tarefa | Como |
|---|---|
| Liberar uma nova escola | Cadastrar escola + campanha + cupom no DoGo Escolas e enviar o código. Nada a fazer aqui |
| Encerrar acesso de uma campanha | Encerrar/pausar no DoGo Escolas; sessões abertas terminam no fim da campanha |
| Derrubar todas as sessões | Trocar `GATE_SECRET` no Worker |
| Código recusado | Ver o log `Código escolar recusado (<MOTIVO>)` do DoGo Escolas |

Detalhes de arquitetura, segurança, rotas liberadas e emergências: `docs/ARQUITETURA.md` e
`docs/CONFIGURACAO-E-INTEGRACOES.md` no repositório `loja-gate`.
