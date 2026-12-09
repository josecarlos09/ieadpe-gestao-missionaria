-- =====================================================================
-- V2 - USUÁRIOS, SESSÕES ENCERRADAS, TENTATIVAS DE LOGIN E AUDITORIA
-- ---------------------------------------------------------------------
-- tb_usuario: um perfil por usuário (ADMIN, PASTOR, COORDENACAO,
--   FINANCEIRO, AGENTE). Login único sem diferenciar maiúsculas.
--   versao_credencial invalida todos os tokens do usuário quando a senha,
--   o perfil ou a situação mudam. versao: bloqueio otimista (If-Match).
-- tb_sessao_encerrada: tokens encerrados por "Sair" (claim jti) até
--   expirarem.
-- tb_tentativa_login: contadores do limite de tentativas quando o Redis
--   está fora (padrão da referência, V23).
-- tb_auditoria: trilha de operações; somente inserção (trigger).
-- =====================================================================

CREATE TABLE tb_usuario (
    usuario_id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    login              VARCHAR(60)  NOT NULL,
    nome               VARCHAR(120) NOT NULL,
    email              VARCHAR(160),
    senha              VARCHAR(100) NOT NULL,
    perfil             VARCHAR(20)  NOT NULL,
    status             VARCHAR(10)  NOT NULL,
    versao_credencial  BIGINT       NOT NULL DEFAULT 0,
    criado_em          TIMESTAMP    NOT NULL,
    atualizado_em      TIMESTAMP    NOT NULL,
    versao             BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_usuario_perfil CHECK (perfil IN ('ADMIN', 'PASTOR', 'COORDENACAO', 'FINANCEIRO', 'AGENTE')),
    CONSTRAINT ck_usuario_status CHECK (status IN ('ATIVO', 'INATIVO')),
    CONSTRAINT ck_usuario_login_preenchido CHECK (length(btrim(login)) > 0),
    CONSTRAINT ck_usuario_nome_preenchido CHECK (length(btrim(nome)) > 0)
);

CREATE UNIQUE INDEX uk_usuario_login ON tb_usuario (lower(login));
CREATE INDEX idx_usuario_perfil_status ON tb_usuario (perfil, status);
CREATE INDEX idx_usuario_nome_sem_acento ON tb_usuario (f_sem_acento(nome));

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        EXECUTE 'CREATE INDEX idx_usuario_nome_sem_acento_trgm ON tb_usuario USING gin (f_sem_acento(nome) gin_trgm_ops)';
    END IF;
END
$$;

COMMENT ON TABLE tb_usuario IS 'Usuários do sistema. Nunca excluídos: inativados (têm histórico na auditoria).';

CREATE TABLE tb_sessao_encerrada (
    sessao_id     UUID        PRIMARY KEY,
    usuario_id    UUID        NOT NULL,
    expira_em     TIMESTAMPTZ NOT NULL,
    encerrada_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sessao_encerrada_expira ON tb_sessao_encerrada (expira_em);

COMMENT ON TABLE tb_sessao_encerrada IS
    'Tokens encerrados por "Sair" (claim jti), até expirarem. Os demais tokens do mesmo usuário continuam valendo.';

CREATE TABLE tb_tentativa_login (
    chave          VARCHAR(250) PRIMARY KEY,
    falhas         INTEGER      NOT NULL,
    inicio_janela  TIMESTAMPTZ  NOT NULL,
    bloqueado_ate  TIMESTAMPTZ,
    bloqueios      INTEGER      NOT NULL DEFAULT 0,
    atualizado_em  TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ck_tentativa_falhas CHECK (falhas >= 0),
    CONSTRAINT ck_tentativa_bloqueios CHECK (bloqueios >= 0)
);

CREATE INDEX idx_tentativa_login_atualizado ON tb_tentativa_login (atualizado_em);

-- Registra uma falha de login de forma atômica (linha travada) e devolve até quando a chave ficou bloqueada,
-- ou NULL se ainda não atingiu o limite. Bloqueio progressivo: base * 2^bloqueios, limitado ao teto.
CREATE OR REPLACE FUNCTION fn_registrar_falha_login(p_chave VARCHAR, p_maximo INTEGER, p_agora TIMESTAMPTZ,
                                                    p_janela INTERVAL, p_base INTERVAL, p_teto INTERVAL)
    RETURNS TIMESTAMPTZ
    LANGUAGE plpgsql AS
$$
DECLARE
    r        tb_tentativa_login%ROWTYPE;
    duracao  INTERVAL;
BEGIN
    INSERT INTO tb_tentativa_login (chave, falhas, inicio_janela, atualizado_em)
    VALUES (p_chave, 0, p_agora, p_agora)
    ON CONFLICT (chave) DO NOTHING;

    SELECT * INTO r FROM tb_tentativa_login WHERE chave = p_chave FOR UPDATE;

    IF r.bloqueado_ate IS NOT NULL AND r.bloqueado_ate > p_agora THEN
        RETURN NULL; -- já bloqueada
    END IF;
    IF r.atualizado_em < p_agora - INTERVAL '24 hours' THEN
        r.bloqueios := 0;
    END IF;
    -- Janela nova: expirou, ou acabou de sair de um bloqueio.
    IF r.bloqueado_ate IS NOT NULL OR r.inicio_janela + p_janela <= p_agora THEN
        r.falhas := 0;
        r.inicio_janela := p_agora;
        r.bloqueado_ate := NULL;
    END IF;
    r.falhas := r.falhas + 1;
    IF r.falhas >= p_maximo THEN
        duracao := LEAST(p_base * power(2, LEAST(r.bloqueios, 20)), p_teto);
        r.bloqueado_ate := p_agora + duracao;
        r.bloqueios := r.bloqueios + 1;
    END IF;
    UPDATE tb_tentativa_login
       SET falhas = r.falhas, inicio_janela = r.inicio_janela, bloqueado_ate = r.bloqueado_ate,
           bloqueios = r.bloqueios, atualizado_em = p_agora
     WHERE chave = p_chave;
    RETURN CASE WHEN r.falhas >= p_maximo THEN r.bloqueado_ate END;
END;
$$;

CREATE TABLE tb_auditoria (
    auditoria_id   UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id     UUID,
    usuario_login  VARCHAR(60),
    data_hora      TIMESTAMPTZ  NOT NULL,
    operacao       VARCHAR(40)  NOT NULL,
    entidade       VARCHAR(40)  NOT NULL,
    registro_id    VARCHAR(64),
    antes          JSONB,
    depois         JSONB,
    resultado      VARCHAR(10)  NOT NULL,
    ip             VARCHAR(64),
    requisicao_id  VARCHAR(64),
    CONSTRAINT ck_auditoria_resultado CHECK (resultado IN ('SUCESSO', 'FALHA'))
);

CREATE INDEX idx_auditoria_data_hora ON tb_auditoria (data_hora DESC);
CREATE INDEX idx_auditoria_entidade_registro ON tb_auditoria (entidade, registro_id);
CREATE INDEX idx_auditoria_usuario_data ON tb_auditoria (usuario_id, data_hora DESC);
CREATE INDEX idx_auditoria_operacao_data ON tb_auditoria (operacao, data_hora DESC);

COMMENT ON TABLE tb_auditoria IS 'Trilha de auditoria. Somente inserção: alterações e exclusões são recusadas.';

CREATE OR REPLACE FUNCTION fn_auditoria_somente_leitura() RETURNS TRIGGER
    LANGUAGE plpgsql AS
$$
BEGIN
    RAISE EXCEPTION 'A trilha de auditoria é somente leitura (operação % recusada).', TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER tg_auditoria_somente_leitura
    BEFORE UPDATE OR DELETE ON tb_auditoria
    FOR EACH ROW EXECUTE FUNCTION fn_auditoria_somente_leitura();

CREATE TRIGGER tg_auditoria_sem_truncate
    BEFORE TRUNCATE ON tb_auditoria
    FOR EACH STATEMENT EXECUTE FUNCTION fn_auditoria_somente_leitura();
