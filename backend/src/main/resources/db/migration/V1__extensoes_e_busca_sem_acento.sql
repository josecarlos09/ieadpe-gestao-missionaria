-- =====================================================================
-- V1 - EXTENSÕES E PESQUISA SEM ACENTO
-- ---------------------------------------------------------------------
-- pgcrypto: gen_random_uuid() nas chaves primárias.
-- f_sem_acento(texto): texto em minúsculas e sem acentos, IMMUTABLE para
-- poder ser indexado. "jose" encontra "José". Mesma regra usada pela API
-- (Normalizer NFD). Padrão herdado do projeto de referência (V13).
--   * Com a extensão unaccent (preferida): unaccent + lower.
--   * Sem permissão para criar a extensão: translate() com as letras
--     acentuadas do português.
-- pg_trgm: índices para pesquisas por parte do texto ("%silva%").
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
    esquema TEXT;
BEGIN
    BEGIN
        CREATE EXTENSION IF NOT EXISTS unaccent;
    EXCEPTION WHEN insufficient_privilege OR undefined_file THEN
        RAISE NOTICE 'V1: extensão unaccent indisponível; f_sem_acento usa translate() (letras do português).';
    END;

    SELECT n.nspname INTO esquema
      FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
     WHERE e.extname = 'unaccent';

    IF esquema IS NOT NULL THEN
        -- Dicionário explícito: o resultado não depende do search_path (seguro para índice).
        EXECUTE format(
            'CREATE OR REPLACE FUNCTION f_sem_acento(texto TEXT) RETURNS TEXT '
            || 'LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS '
            || '$body$ SELECT lower(%I.unaccent(%L::regdictionary, texto)) $body$',
            esquema, esquema || '.unaccent');
    ELSE
        CREATE OR REPLACE FUNCTION f_sem_acento(texto TEXT) RETURNS TEXT
            LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS
        $sql$
            SELECT lower(translate(texto,
                'ÁÀÂÃÄÅáàâãäåÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñÝýÿ',
                'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNnYyy'))
        $sql$;
    END IF;
END
$$;

COMMENT ON FUNCTION f_sem_acento(TEXT) IS
    'Texto em minúsculas e sem acentos, para pesquisas que ignoram acentuação e maiúsculas.';

DO $$
BEGIN
    BEGIN
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION WHEN insufficient_privilege OR undefined_file THEN
        RAISE NOTICE 'V1: pg_trgm indisponível; as pesquisas funcionam sem índice trigram.';
    END;
END
$$;
