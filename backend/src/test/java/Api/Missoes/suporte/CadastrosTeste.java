package Api.Missoes.suporte;

import Api.Missoes.enums.SituacaoAgente;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.AreaModel;
import Api.Missoes.models.CongregacaoModel;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.AgenteRepository;
import Api.Missoes.repositorys.AreaRepository;
import Api.Missoes.repositorys.CongregacaoRepository;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Cria área, congregação e agente direto no banco para os testes de talões e da área do agente. */
@Component
public class CadastrosTeste {

    private final AreaRepository areas;
    private final CongregacaoRepository congregacoes;
    private final AgenteRepository agentes;

    public CadastrosTeste(AreaRepository areas, CongregacaoRepository congregacoes, AgenteRepository agentes) {
        this.areas = areas;
        this.congregacoes = congregacoes;
        this.agentes = agentes;
    }

    public AgenteModel agente(String nome, UsuarioModel usuario) {
        String sufixo = UUID.randomUUID().toString().substring(0, 8);
        AreaModel a = new AreaModel();
        a.setNome("Área " + sufixo);
        CongregacaoModel c = new CongregacaoModel();
        c.setNome("Congregação " + sufixo);
        AreaModel area = areas.saveAndFlush(a);
        c.setArea(area);
        AgenteModel agente = new AgenteModel();
        agente.setNome(nome + " " + sufixo);
        agente.setArea(area);
        agente.setCongregacao(congregacoes.saveAndFlush(c));
        agente.setUsuario(usuario);
        return agentes.saveAndFlush(agente);
    }

    public AgenteModel agente(String nome) {
        return agente(nome, null);
    }

    public AgenteModel inativo(String nome) {
        AgenteModel a = agente(nome);
        a.setSituacao(SituacaoAgente.INATIVO);
        return agentes.saveAndFlush(a);
    }
}
