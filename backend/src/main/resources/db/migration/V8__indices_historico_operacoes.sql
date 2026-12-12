-- =====================================================================
-- V8 - ÍNDICES DO HISTÓRICO DE OPERAÇÕES
-- ---------------------------------------------------------------------
-- Medido com 1 milhão de registros (relatório de 11/12/2026):
--  * busca por usuário (login que começa com o texto) caía em leitura
--    sequencial da tabela (~440 ms); com o índice abaixo, ~50 ms.
--  * "só as falhas" contava percorrendo a tabela (~170-400 ms); com o
--    índice parcial, ~5 ms (falhas são poucas: o índice é pequeno).
--  * a lista ordena por data e id (ordem estável entre páginas). Com o
--    índice (data_hora, auditoria_id) a página sai do próprio índice e
--    só as linhas mostradas são lidas da tabela: página 400 de ~200-800 ms
--    para ~6 ms. Ele substitui idx_auditoria_data_hora (mesma 1ª coluna).
--  * idx_auditoria_usuario_data não era usado por nenhuma consulta (a
--    tela filtra pelo login, não pelo id) e só custava em cada gravação.
-- =====================================================================

CREATE INDEX IF NOT EXISTS idx_auditoria_data_hora_id
    ON tb_auditoria (data_hora DESC, auditoria_id DESC);
DROP INDEX IF EXISTS idx_auditoria_data_hora;

CREATE INDEX IF NOT EXISTS idx_auditoria_login_data
    ON tb_auditoria (lower(usuario_login) text_pattern_ops, data_hora DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_falhas_data
    ON tb_auditoria (data_hora DESC) WHERE resultado = 'FALHA';

DROP INDEX IF EXISTS idx_auditoria_usuario_data;
