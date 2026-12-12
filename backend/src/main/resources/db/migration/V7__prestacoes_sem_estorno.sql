-- =====================================================================
-- V7 - PRESTAÇÃO DE CONTAS SEM ESTORNO
-- ---------------------------------------------------------------------
-- Regra do usuário (11/12/2026): não existe estorno de talão, de folha
-- nem de valor. Uma prestação lançada errada é EXCLUÍDA (com registro
-- na auditoria) e lançada de novo.
--
-- As prestações que já estavam estornadas não contavam nos totais;
-- elas são excluídas aqui, para os totais continuarem os mesmos. Cada
-- exclusão fica na trilha de auditoria, com o retrato do que existia.
-- =====================================================================

INSERT INTO tb_auditoria (usuario_login, data_hora, operacao, entidade, registro_id, antes, depois, resultado)
SELECT 'migracao-v7',
       now(),
       'PRESTACAO_EXCLUIDA',
       'PRESTACAO_CONTAS',
       p.prestacao_id::text,
       jsonb_build_object(
           'talao', t.numero,
           'agente', a.nome,
           'dataPrestacao', p.data_prestacao,
           'quantidadeFolhas', p.quantidade_folhas,
           'valorTotal', p.valor_total,
           'finalizaTalao', p.finaliza_talao,
           'motivo', 'Prestação que estava estornada, excluída quando o estorno deixou de existir.'),
       NULL,
       'SUCESSO'
  FROM tb_prestacao_contas p
  JOIN tb_talao t ON t.talao_id = p.talao_id
  JOIN tb_agente a ON a.agente_id = p.agente_id
 WHERE p.estornada;

DELETE FROM tb_prestacao_contas WHERE estornada;

ALTER TABLE tb_prestacao_contas DROP CONSTRAINT ck_prestacao_estorno_coerente;
ALTER TABLE tb_prestacao_contas
    DROP COLUMN estornada,
    DROP COLUMN estornada_em,
    DROP COLUMN estornada_por_id,
    DROP COLUMN motivo_estorno;
