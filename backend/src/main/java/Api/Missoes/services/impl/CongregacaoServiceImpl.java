package Api.Missoes.services.impl;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.models.AreaModel;
import Api.Missoes.models.CongregacaoModel;
import Api.Missoes.repositorys.CongregacaoRepository;
import Api.Missoes.services.AuditoriaService;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Congregações: toda congregação pertence a uma área ativa, informada no cadastro e na edição. */
@Service
public class CongregacaoServiceImpl extends CadastroApoioServiceBase<CongregacaoModel> {

    private final AreaServiceImpl areas;

    public CongregacaoServiceImpl(CongregacaoRepository repositorio, AuditoriaService auditoria,
                                  NamedParameterJdbcTemplate jdbc, AreaServiceImpl areas) {
        super(repositorio, auditoria, jdbc, CongregacaoModel::new, "CONGREGACAO", "congregação",
                new Operacoes(OperacaoAuditoria.CONGREGACAO_CRIADA, OperacaoAuditoria.CONGREGACAO_ALTERADA,
                        OperacaoAuditoria.CONGREGACAO_EXCLUIDA),
                List.of(new Uso("SELECT count(*) FROM tb_agente WHERE congregacao_id = :id", "agente", "agentes"),
                        new Uso("SELECT count(*) FROM tb_prestacao_contas WHERE congregacao_id = :id",
                                "prestação de contas", "prestações de contas")));
        this.areas = areas;
    }

    /** Sem área a congregação não existe: este atalho do cadastro genérico é recusado. */
    @Override
    public CongregacaoModel criar(String nome) {
        throw semArea();
    }

    @Override
    public CongregacaoModel atualizar(UUID id, long versaoEsperada, String nome) {
        throw semArea();
    }

    @Transactional
    public CongregacaoModel criar(String nome, UUID areaId) {
        AreaModel area = areaValida(areaId);
        return criar(nome, c -> c.setArea(area));
    }

    @Transactional
    public CongregacaoModel atualizar(UUID id, long versaoEsperada, String nome, UUID areaId) {
        CongregacaoModel atual = buscarPorId(id);
        // Manter a área de antes vale mesmo se ela foi inativada depois; trocar exige uma área ativa.
        AreaModel area = atual.getArea() != null && atual.getArea().getId().equals(areaId)
                ? atual.getArea() : areaValida(areaId);
        return atualizar(id, versaoEsperada, nome, c -> c.setArea(area));
    }

    @Override
    protected Map<String, Object> retrato(CongregacaoModel registro) {
        Map<String, Object> m = super.retrato(registro);
        m.put("area", registro.getArea() == null ? null : registro.getArea().getNome());
        return m;
    }

    private AreaModel areaValida(UUID areaId) {
        if (areaId == null) {
            throw semArea();
        }
        return areas.buscarAtivo(areaId);
    }

    private static RegraNegocioException semArea() {
        return new RegraNegocioException("Informe a área da congregação.");
    }
}
