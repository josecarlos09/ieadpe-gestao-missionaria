package Api.Missoes.services.impl;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.models.AreaModel;
import Api.Missoes.repositorys.AreaRepository;
import Api.Missoes.services.AuditoriaService;
import org.springframework.stereotype.Service;

@Service
public class AreaServiceImpl extends CadastroApoioServiceBase<AreaModel> {

    public AreaServiceImpl(AreaRepository repositorio, AuditoriaService auditoria) {
        super(repositorio, auditoria, AreaModel::new, "AREA", "área", OperacaoAuditoria.AREA_CRIADA,
                OperacaoAuditoria.AREA_ALTERADA);
    }
}
