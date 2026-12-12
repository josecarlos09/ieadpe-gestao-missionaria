-- ---------------------------------------------------------------------
-- O perfil FINANCEIRO deixa de existir (decisão da coordenação, 11/12/2026).
-- Quem o tinha passa para COORDENACAO, que tem o mesmo acesso administrativo.
-- versao_credencial sobe para invalidar os tokens emitidos com o perfil antigo.
-- ---------------------------------------------------------------------
UPDATE tb_usuario
   SET perfil = 'COORDENACAO',
       versao_credencial = versao_credencial + 1,
       atualizado_em = now()
 WHERE perfil = 'FINANCEIRO';

ALTER TABLE tb_usuario DROP CONSTRAINT ck_usuario_perfil;
ALTER TABLE tb_usuario
    ADD CONSTRAINT ck_usuario_perfil CHECK (perfil IN ('ADMIN', 'PASTOR', 'COORDENACAO', 'AGENTE'));
