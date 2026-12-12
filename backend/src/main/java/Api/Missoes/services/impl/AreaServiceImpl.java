package Api.Missoes.services.impl;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.models.AreaModel;
import Api.Missoes.repositorys.AreaRepository;
import Api.Missoes.services.AuditoriaService;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AreaServiceImpl extends CadastroApoioServiceBase<AreaModel> {

    private final NamedParameterJdbcTemplate jdbc;

    public AreaServiceImpl(AreaRepository repositorio, AuditoriaService auditoria, NamedParameterJdbcTemplate jdbc) {
        super(repositorio, auditoria, jdbc, AreaModel::new, "AREA", "área",
                new Operacoes(OperacaoAuditoria.AREA_CRIADA, OperacaoAuditoria.AREA_ALTERADA,
                        OperacaoAuditoria.AREA_EXCLUIDA),
                List.of(new Uso("SELECT count(*) FROM tb_congregacao WHERE area_id = :id", "congregação",
                                "congregações"),
                        new Uso("SELECT count(*) FROM tb_agente WHERE area_id = :id", "agente", "agentes"),
                        new Uso("SELECT count(*) FROM tb_prestacao_contas WHERE area_id = :id", "prestação de contas",
                                "prestações de contas")));
        this.jdbc = jdbc;
    }

    /** Quantas congregações cada área tem (uma consulta para a página inteira da listagem). */
    @Transactional(readOnly = true)
    public Map<UUID, Long> contarCongregacoes(Collection<UUID> areas) {
        Map<UUID, Long> contagem = new HashMap<>();
        if (areas.isEmpty()) {
            return contagem;
        }
        jdbc.query("SELECT area_id, count(*) AS n FROM tb_congregacao WHERE area_id IN (:areas) GROUP BY area_id",
                new MapSqlParameterSource("areas", areas),
                rs -> {
                    contagem.put(rs.getObject("area_id", UUID.class), rs.getLong("n"));
                });
        return contagem;
    }
}
