package Api.Missoes.services.impl;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.models.CongregacaoModel;
import Api.Missoes.repositorys.CongregacaoRepository;
import Api.Missoes.services.AuditoriaService;
import org.springframework.stereotype.Service;

@Service
public class CongregacaoServiceImpl extends CadastroApoioServiceBase<CongregacaoModel> {

    public CongregacaoServiceImpl(CongregacaoRepository repositorio, AuditoriaService auditoria) {
        super(repositorio, auditoria, CongregacaoModel::new, "CONGREGACAO", "congregação", OperacaoAuditoria.CONGREGACAO_CRIADA,
                OperacaoAuditoria.CONGREGACAO_ALTERADA);
    }
}
