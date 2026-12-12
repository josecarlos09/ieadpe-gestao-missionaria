-- Toda congregação passa a pertencer a uma área.
-- A coluna aceita nulo só por causa das congregações já cadastradas que não puderam ser deduzidas (sem agente):
-- a API exige a área em todo cadastro e edição, e a tela mostra "Sem área" para a coordenação completar.
ALTER TABLE tb_congregacao
    ADD COLUMN area_id UUID REFERENCES tb_area (area_id) ON DELETE RESTRICT;

CREATE INDEX idx_congregacao_area ON tb_congregacao (area_id);

-- Dedução pelos agentes: a área que os agentes da congregação mais usam (empate: a de menor nome).
UPDATE tb_congregacao c
SET area_id = d.area_id
FROM (SELECT DISTINCT ON (a.congregacao_id) a.congregacao_id, a.area_id
      FROM tb_agente a
               JOIN tb_area ar ON ar.area_id = a.area_id
      GROUP BY a.congregacao_id, a.area_id, ar.nome
      ORDER BY a.congregacao_id, count(*) DESC, ar.nome) d
WHERE d.congregacao_id = c.congregacao_id;
