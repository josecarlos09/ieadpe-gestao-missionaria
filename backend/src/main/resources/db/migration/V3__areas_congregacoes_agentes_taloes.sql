-- =====================================================================
-- V3 - ÁREAS, CONGREGAÇÕES, AGENTES, TALÕES E ASSOCIAÇÕES
-- ---------------------------------------------------------------------
-- Congregação e área são escolhidas de forma independente no cadastro
-- do agente (decisão de 09/12/2026). O número do talão é informado pelo
-- usuário e é único por valor de face. Um talão tem no máximo uma
-- associação aberta (fim IS NULL); transferir encerra a atual e abre
-- outra. Registros com histórico não são excluídos, só inativados.
-- Privilégios do usuário da aplicação: ALTER DEFAULT PRIVILEGES do
-- initdb (scripts/docker/initdb).
-- =====================================================================

CREATE TABLE tb_area (
    area_id        UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    nome           VARCHAR(120) NOT NULL,
    ativo          BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em      TIMESTAMP    NOT NULL,
    atualizado_em  TIMESTAMP    NOT NULL,
    versao         BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_area_nome_preenchido CHECK (length(btrim(nome)) > 0)
);
CREATE UNIQUE INDEX uk_area_nome ON tb_area (lower(nome));

CREATE TABLE tb_congregacao (
    congregacao_id UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    nome           VARCHAR(120) NOT NULL,
    ativo          BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em      TIMESTAMP    NOT NULL,
    atualizado_em  TIMESTAMP    NOT NULL,
    versao         BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_congregacao_nome_preenchido CHECK (length(btrim(nome)) > 0)
);
CREATE UNIQUE INDEX uk_congregacao_nome ON tb_congregacao (lower(nome));

CREATE TABLE tb_agente (
    agente_id      UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    nome           VARCHAR(120) NOT NULL,
    cpf            VARCHAR(11),
    telefone       VARCHAR(20),
    email          VARCHAR(160),
    congregacao_id UUID         NOT NULL REFERENCES tb_congregacao (congregacao_id),
    area_id        UUID         NOT NULL REFERENCES tb_area (area_id),
    situacao       VARCHAR(10)  NOT NULL,
    data_cadastro  DATE         NOT NULL,
    observacoes    VARCHAR(500),
    usuario_id     UUID         REFERENCES tb_usuario (usuario_id),
    criado_em      TIMESTAMP    NOT NULL,
    atualizado_em  TIMESTAMP    NOT NULL,
    versao         BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_agente_situacao CHECK (situacao IN ('ATIVO', 'INATIVO')),
    CONSTRAINT ck_agente_nome_preenchido CHECK (length(btrim(nome)) > 0),
    CONSTRAINT ck_agente_cpf_digitos CHECK (cpf IS NULL OR cpf ~ '^[0-9]{11}$')
);
CREATE UNIQUE INDEX uk_agente_cpf ON tb_agente (cpf) WHERE cpf IS NOT NULL;
CREATE UNIQUE INDEX uk_agente_usuario ON tb_agente (usuario_id) WHERE usuario_id IS NOT NULL;
CREATE INDEX idx_agente_area ON tb_agente (area_id);
CREATE INDEX idx_agente_congregacao ON tb_agente (congregacao_id);
CREATE INDEX idx_agente_situacao ON tb_agente (situacao);
CREATE INDEX idx_agente_nome_sem_acento ON tb_agente (f_sem_acento(nome));

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        EXECUTE 'CREATE INDEX idx_agente_nome_sem_acento_trgm ON tb_agente USING gin (f_sem_acento(nome) gin_trgm_ops)';
    END IF;
END
$$;

CREATE TABLE tb_talao (
    talao_id        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    numero          VARCHAR(20)   NOT NULL,
    valor_face      NUMERIC(12,2) NOT NULL,
    situacao        VARCHAR(12)   NOT NULL,
    agente_atual_id UUID          REFERENCES tb_agente (agente_id),
    observacoes     VARCHAR(500),
    criado_em       TIMESTAMP     NOT NULL,
    atualizado_em   TIMESTAMP     NOT NULL,
    versao          BIGINT        NOT NULL DEFAULT 0,
    CONSTRAINT ck_talao_valor_face CHECK (valor_face IN (2, 10, 20, 50, 100)),
    CONSTRAINT ck_talao_situacao CHECK (situacao IN ('DISPONIVEL', 'COM_AGENTE', 'FINALIZADO', 'INATIVO')),
    CONSTRAINT ck_talao_agente_coerente CHECK ((situacao = 'COM_AGENTE') = (agente_atual_id IS NOT NULL)),
    CONSTRAINT ck_talao_numero_preenchido CHECK (length(btrim(numero)) > 0)
);
CREATE UNIQUE INDEX uk_talao_numero_valor ON tb_talao (numero, valor_face);
CREATE INDEX idx_talao_situacao ON tb_talao (situacao);
CREATE INDEX idx_talao_agente_atual ON tb_talao (agente_atual_id);

CREATE TABLE tb_associacao_talao (
    associacao_id  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    talao_id       UUID        NOT NULL REFERENCES tb_talao (talao_id),
    agente_id      UUID        NOT NULL REFERENCES tb_agente (agente_id),
    inicio         TIMESTAMP   NOT NULL,
    fim            TIMESTAMP,
    motivo_fim     VARCHAR(15),
    responsavel_id UUID        REFERENCES tb_usuario (usuario_id),
    CONSTRAINT ck_associacao_motivo CHECK (motivo_fim IS NULL OR motivo_fim IN ('DEVOLUCAO', 'TRANSFERENCIA', 'FINALIZACAO')),
    CONSTRAINT ck_associacao_fim_coerente CHECK ((fim IS NULL) = (motivo_fim IS NULL)),
    CONSTRAINT ck_associacao_periodo CHECK (fim IS NULL OR fim >= inicio)
);
CREATE UNIQUE INDEX uk_associacao_aberta ON tb_associacao_talao (talao_id) WHERE fim IS NULL;
CREATE INDEX idx_associacao_agente ON tb_associacao_talao (agente_id, inicio);
CREATE INDEX idx_associacao_talao ON tb_associacao_talao (talao_id, inicio);
