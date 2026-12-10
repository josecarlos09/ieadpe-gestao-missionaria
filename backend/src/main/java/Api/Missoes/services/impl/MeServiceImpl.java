package Api.Missoes.services.impl;

import Api.Missoes.dtos.MeuTalaoResponseDto;
import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.AssociacaoTalaoModel;
import Api.Missoes.models.TalaoModel;
import Api.Missoes.services.AgenteService;
import Api.Missoes.services.MeService;
import Api.Missoes.services.TalaoService;
import Api.Missoes.services.UsuarioService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class MeServiceImpl implements MeService {

    private final UsuarioService usuarios;
    private final AgenteService agentes;
    private final TalaoService taloes;

    public MeServiceImpl(UsuarioService usuarios, AgenteService agentes, TalaoService taloes) {
        this.usuarios = usuarios;
        this.agentes = agentes;
        this.taloes = taloes;
    }

    @Override
    @Transactional(readOnly = true)
    public AgenteModel meuAgente() {
        return agentes.buscarPorUsuario(usuarios.buscarAutenticado().getUsuarioId())
                .orElseThrow(() -> new NotFoundException("Seu cadastro de agente ainda não foi concluído. "
                        + "Procure a coordenação do Departamento de Missões."));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MeuTalaoResponseDto> meusTaloes(SituacaoTalao situacao, Pageable pageable) {
        UUID agenteId = meuAgente().getAgenteId();
        return taloes.listarDoAgente(agenteId, situacao, pageable).map(t -> MeuTalaoResponseDto.de(t, agenteId));
    }

    @Override
    @Transactional(readOnly = true)
    public MeuTalaoResponseDto meuTalao(UUID talaoId) {
        UUID agenteId = meuAgente().getAgenteId();
        return MeuTalaoResponseDto.de(taloes.buscarDoAgente(talaoId, agenteId), agenteId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssociacaoTalaoModel> minhasAssociacoes(UUID talaoId) {
        UUID agenteId = meuAgente().getAgenteId();
        taloes.buscarDoAgente(talaoId, agenteId);
        return taloes.historico(talaoId).stream()
                .filter(a -> a.getAgente().getAgenteId().equals(agenteId))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public TalaoModel talaoParaExtrato(UUID talaoId) {
        return taloes.buscarDoAgente(talaoId, meuAgente().getAgenteId());
    }
}
