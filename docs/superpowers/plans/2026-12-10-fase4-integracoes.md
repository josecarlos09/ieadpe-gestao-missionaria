# Fase 4 — Relatórios completos, e-mail, recuperação de senha e importação

> Execução inline (superpowers:executing-plans), pedido do responsável em 10/12/2026: "faça tudo que falta, me
> entregue a aplicação completa".

**Goal:** fechar o MVP da especificação: histórico mensal nos relatórios 2 e 4, envio de relatório por e-mail com
histórico e reenvio, recuperação de senha por e-mail, importação de planilhas com mapeamento, prévia e duplicidades.

**Spec:** `docs/superpowers/specs/2026-12-09-sistema-missoes-design.md` (seções 6, 7, 8, 9, 11, 13-A).

**Tech:** Spring Boot 4.2, spring-boot-starter-mail (aprovado), resilience4j-spring-boot4 2.4.0 (aprovado; uso
programático, sem AOP), GreenMail nos testes, Apache POI (leitura), React 19.

## Global Constraints
- Só perfis administrativos usam `/emails` e `/importacoes`; agente recebe 403.
- E-mail: SMTP por variáveis de ambiente (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`);
  sem `MAIL_HOST` o envio responde 409 "envio de e-mail não configurado" e a recuperação de senha some do login.
- Assunto e mensagem opcional informados pelo usuário (13-A). Falha definitiva fica registrada e pode ser reenviada.
- Recuperação: token de uso único, guardado só como hash SHA-256, expira em 30 min; resposta igual exista ou não o
  usuário (sem enumeração).
- Importação: .xlsx até 5 MB e 5000 linhas; duplicidade nunca é gravada automaticamente; chave natural da prestação
  (talão, data, folhas, agente); confirmação transacional; mesmo arquivo (hash) concluído exige confirmação explícita.
- Nada de credenciais em logs, respostas ou commits.

## Review Focus
1. Planilha com datas em texto (dd/mm/aaaa), números com "R$" e vírgula, linhas vazias no meio → lidas, não rejeitadas.
2. Mesmo talão/prestação repetido dentro do próprio arquivo → DUPLICADA, não gravada duas vezes.
3. Token de recuperação usado duas vezes ou expirado → 422, senha não muda.
4. SMTP fora do ar → envio registrado como FALHOU com erro legível; reenvio funciona quando volta.
5. Histórico mensal: soma das colunas de meses = total da linha = total do relatório.

## Tasks
1. **Relatórios — histórico mensal** (POR_AGENTE e POR_CONGREGACAO): `RelatorioDto.historico`
   (`meses`, `linhas[{rotulo, valores[], total}]`, `totais[]`); tela (tabela com rolagem), PDF (seção), Excel (aba
   "Histórico mensal"). POR_CONGREGACAO agrupa só por congregação (corrige M6). Teste: soma dos meses = total.
2. **Migração V5** + modelos: `tb_envio_email`, `tb_token_recuperacao`, `tb_importacao`, `tb_importacao_linha`.
3. **E-mail**: `EmailService` (JavaMailSender + Retry/CircuitBreaker), `POST /emails`, `GET /emails`,
   `POST /emails/{id}/reenvio`, `GET /emails/configuracao`; auditoria EMAIL_ENVIADO. Testes com GreenMail.
4. **Recuperação de senha**: `POST /autenticacao/recuperacao`, `POST /autenticacao/recuperacao/redefinir`,
   `GET /autenticacao/recuperacao/disponivel`; encerra sessões (versão da credencial). Testes.
5. **Importação (backend)**: upload/detecção/mapeamento sugerido, prévia com validação e duplicidades, confirmação,
   histórico, modelo .xlsx por tipo (AGENTES, TALOES, PRESTACOES). Testes.
6. **Frontend — e-mail e relatórios**: histórico mensal na tela, "Enviar por e-mail", página de envios com reenvio.
7. **Frontend — recuperação de senha**: link no login (só com SMTP), páginas recuperar/redefinir.
8. **Frontend — importação**: menu Importação, assistente (tipo+arquivo, mapeamento, prévia, confirmação), histórico.
9. **Matriz de permissões, documentação** (CONTRATO_API, MATRIZ-PERMISSOES, README, .env.example, compose),
   suítes completas, Docker, fumaça, navegador, revisão final.
