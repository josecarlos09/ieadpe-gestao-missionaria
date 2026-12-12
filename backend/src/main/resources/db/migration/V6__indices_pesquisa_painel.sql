-- =====================================================================
-- V6 - ÍNDICES PARA A PESQUISA DE ÁREAS E CONGREGAÇÕES E PARA O PAINEL
-- ---------------------------------------------------------------------
-- A pesquisa com autocompletar do painel (11/12/2026) filtra áreas e
-- congregações por f_sem_acento(nome) LIKE '%texto%' (LikeSemAcento).
-- O índice uk_*_nome (lower(nome)) não serve para isso; o trigram serve
-- para "contém", como já existe para o nome do agente (V3). Só é criado
-- quando a extensão pg_trgm está disponível (V1).
--
-- "Últimas prestações de contas" ordena por registrado_em DESC e lê só
-- 8 linhas: sem índice o banco ordena a tabela inteira a cada abertura.
-- =====================================================================

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_area_nome_sem_acento_trgm '
             || 'ON tb_area USING gin (f_sem_acento(nome) gin_trgm_ops)';
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_congregacao_nome_sem_acento_trgm '
             || 'ON tb_congregacao USING gin (f_sem_acento(nome) gin_trgm_ops)';
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_prestacao_registrado_em ON tb_prestacao_contas (registrado_em DESC);
