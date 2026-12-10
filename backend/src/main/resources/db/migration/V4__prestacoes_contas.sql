-- =====================================================================
-- V4 - PRESTAÇÃO DE CONTAS
-- ---------------------------------------------------------------------
-- Cada linha é o que o agente trouxe de um talão numa data: folhas
-- vendidas e o dinheiro. Vendido = entregue = arrecadado na data da
-- prestação (regra 3 da spec). Imutável: corrigir é estornar (marca
-- a linha, com motivo, quem e quando) e lançar de novo. Congregação e
-- área são copiadas do agente no lançamento, para o histórico não mudar
-- se o agente trocar de congregação.
-- =====================================================================

CREATE TABLE tb_prestacao_contas (
    prestacao_id      UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    talao_id          UUID          NOT NULL REFERENCES tb_talao (talao_id),
    agente_id         UUID          NOT NULL REFERENCES tb_agente (agente_id),
    congregacao_id    UUID          NOT NULL REFERENCES tb_congregacao (congregacao_id),
    area_id           UUID          NOT NULL REFERENCES tb_area (area_id),
    data_prestacao    DATE          NOT NULL,
    quantidade_folhas INTEGER       NOT NULL,
    valor_unitario    NUMERIC(12,2) NOT NULL,
    valor_total       NUMERIC(12,2) NOT NULL,
    finaliza_talao    BOOLEAN       NOT NULL DEFAULT FALSE,
    origem            VARCHAR(12)   NOT NULL DEFAULT 'MANUAL',
    observacoes       VARCHAR(500),
    registrado_por_id UUID          REFERENCES tb_usuario (usuario_id),
    registrado_em     TIMESTAMP     NOT NULL,
    estornada         BOOLEAN       NOT NULL DEFAULT FALSE,
    estornada_em      TIMESTAMP,
    estornada_por_id  UUID          REFERENCES tb_usuario (usuario_id),
    motivo_estorno    VARCHAR(300),
    CONSTRAINT ck_prestacao_quantidade CHECK (quantidade_folhas > 0),
    CONSTRAINT ck_prestacao_valor_unitario CHECK (valor_unitario IN (2, 10, 20, 50, 100)),
    CONSTRAINT ck_prestacao_total CHECK (valor_total = quantidade_folhas * valor_unitario),
    CONSTRAINT ck_prestacao_origem CHECK (origem IN ('MANUAL', 'IMPORTACAO')),
    CONSTRAINT ck_prestacao_estorno_coerente CHECK (
        estornada = (estornada_em IS NOT NULL) AND estornada = (motivo_estorno IS NOT NULL))
);
CREATE INDEX idx_prestacao_data ON tb_prestacao_contas (data_prestacao);
CREATE INDEX idx_prestacao_agente_data ON tb_prestacao_contas (agente_id, data_prestacao);
CREATE INDEX idx_prestacao_area_data ON tb_prestacao_contas (area_id, data_prestacao);
CREATE INDEX idx_prestacao_congregacao_data ON tb_prestacao_contas (congregacao_id, data_prestacao);
CREATE INDEX idx_prestacao_talao ON tb_prestacao_contas (talao_id, data_prestacao);
