-- =====================================================================
-- V5 - E-MAILS, RECUPERAÇÃO DE SENHA E IMPORTAÇÃO DE PLANILHAS
-- ---------------------------------------------------------------------
-- tb_envio_email: cada relatório enviado (ou que falhou), para histórico
--   e reenvio. Os filtros guardados permitem gerar o mesmo relatório de novo.
-- tb_token_recuperacao: link de redefinição de senha. Só o hash SHA-256 do
--   token é guardado; uso único; expira em 30 minutos.
-- tb_importacao / tb_importacao_linha: planilha enviada, mapeamento das
--   colunas, e o resultado da validação de cada linha (relatório de erros).
--   Duplicidades nunca são gravadas automaticamente.
-- =====================================================================

CREATE TABLE tb_envio_email (
    envio_id      UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    relatorio     VARCHAR(40)   NOT NULL,
    formato       VARCHAR(4)    NOT NULL,
    filtros       JSONB         NOT NULL,
    destinatario  VARCHAR(254)  NOT NULL,
    assunto       VARCHAR(200)  NOT NULL,
    mensagem      VARCHAR(2000),
    situacao      VARCHAR(10)   NOT NULL,
    erro          VARCHAR(500),
    tentativas    INTEGER       NOT NULL DEFAULT 0,
    usuario_id    UUID          REFERENCES tb_usuario (usuario_id),
    criado_em     TIMESTAMP     NOT NULL,
    enviado_em    TIMESTAMP,
    reenvio_de_id UUID          REFERENCES tb_envio_email (envio_id),
    CONSTRAINT ck_envio_formato CHECK (formato IN ('pdf', 'xlsx')),
    CONSTRAINT ck_envio_situacao CHECK (situacao IN ('ENVIADO', 'FALHOU'))
);
CREATE INDEX idx_envio_criado ON tb_envio_email (criado_em DESC);

CREATE TABLE tb_token_recuperacao (
    token_id    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id  UUID        NOT NULL REFERENCES tb_usuario (usuario_id),
    token_hash  VARCHAR(64) NOT NULL UNIQUE,
    criado_em   TIMESTAMP   NOT NULL,
    expira_em   TIMESTAMP   NOT NULL,
    usado_em    TIMESTAMP
);
CREATE INDEX idx_token_usuario ON tb_token_recuperacao (usuario_id, criado_em DESC);

CREATE TABLE tb_importacao (
    importacao_id      UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo               VARCHAR(12)  NOT NULL,
    arquivo_nome       VARCHAR(255) NOT NULL,
    arquivo_hash       VARCHAR(64)  NOT NULL,
    arquivo            BYTEA        NOT NULL,
    situacao           VARCHAR(12)  NOT NULL,
    colunas            JSONB        NOT NULL,
    mapeamento         JSONB,
    linhas_total       INTEGER      NOT NULL DEFAULT 0,
    linhas_validas     INTEGER      NOT NULL DEFAULT 0,
    linhas_duplicadas  INTEGER      NOT NULL DEFAULT 0,
    linhas_erro        INTEGER      NOT NULL DEFAULT 0,
    linhas_importadas  INTEGER      NOT NULL DEFAULT 0,
    usuario_id         UUID         REFERENCES tb_usuario (usuario_id),
    criado_em          TIMESTAMP    NOT NULL,
    concluido_em       TIMESTAMP,
    versao             BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_importacao_tipo CHECK (tipo IN ('AGENTES', 'TALOES', 'PRESTACOES')),
    CONSTRAINT ck_importacao_situacao CHECK (situacao IN ('ENVIADA', 'VALIDADA', 'CONCLUIDA', 'DESCARTADA'))
);
CREATE INDEX idx_importacao_hash ON tb_importacao (arquivo_hash);
CREATE INDEX idx_importacao_criado ON tb_importacao (criado_em DESC);

CREATE TABLE tb_importacao_linha (
    linha_id      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    importacao_id UUID        NOT NULL REFERENCES tb_importacao (importacao_id) ON DELETE CASCADE,
    numero_linha  INTEGER     NOT NULL,
    dados         JSONB       NOT NULL,
    situacao      VARCHAR(10) NOT NULL,
    mensagens     JSONB       NOT NULL,
    CONSTRAINT ck_linha_situacao CHECK (situacao IN ('VALIDA', 'DUPLICADA', 'ERRO', 'IMPORTADA'))
);
CREATE INDEX idx_linha_importacao ON tb_importacao_linha (importacao_id, numero_linha);

ALTER TABLE tb_prestacao_contas ADD COLUMN importacao_id UUID REFERENCES tb_importacao (importacao_id);
