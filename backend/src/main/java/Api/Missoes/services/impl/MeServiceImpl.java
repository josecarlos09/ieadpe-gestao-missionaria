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
    private final Api.Missoes.services.PrestacaoService prestacoes;
    private final Api.Missoes.repositorys.AssociacaoTalaoRepository associacoes;

    public MeServiceImpl(UsuarioService usuarios, AgenteService agentes, TalaoService taloes,
                         Api.Missoes.services.PrestacaoService prestacoes,
                         Api.Missoes.repositorys.AssociacaoTalaoRepository associacoes) {
        this.usuarios = usuarios;
        this.agentes = agentes;
        this.taloes = taloes;
        this.prestacoes = prestacoes;
        this.associacoes = associacoes;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<Api.Missoes.models.PrestacaoContasModel> minhasPrestacoes(java.time.LocalDate desde,
                                                                         java.time.LocalDate ate, Pageable pageable) {
        UUID agenteId = meuAgente().getAgenteId();
        return prestacoes.listar(new Api.Missoes.dtos.FiltroPrestacoes(agenteId, null, null, null, desde, ate, null),
                pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Api.Missoes.dtos.MeuResumoResponseDto meuResumo() {
        UUID agenteId = meuAgente().getAgenteId();
        java.time.LocalDate hoje = Api.Missoes.utils.Relogio.agora().toLocalDate();
        var mes = prestacoes.total(new Api.Missoes.dtos.FiltroPrestacoes(agenteId, null, null, null,
                hoje.withDayOfMonth(1), hoje, null));
        var ano = prestacoes.total(new Api.Missoes.dtos.FiltroPrestacoes(agenteId, null, null, null,
                hoje.withDayOfYear(1), hoje, null));
        var tudo = prestacoes.total(new Api.Missoes.dtos.FiltroPrestacoes(agenteId, null, null, null, null, null,
                null));
        long comigo = taloes.listarDoAgente(agenteId, SituacaoTalao.COM_AGENTE, Pageable.unpaged()).stream()
                .filter(t -> t.getAgenteAtual() != null && t.getAgenteAtual().getAgenteId().equals(agenteId))
                .count();
        return new Api.Missoes.dtos.MeuResumoResponseDto(comigo, mes.folhas(), mes.valor(), ano.folhas(),
                ano.valor(), tudo.valor());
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
    public List<AssociacaoTalaoModel> minhasEntregas() {
        return associacoes.findTop500ByAgenteAgenteIdOrderByInicioDescAssociacaoIdDesc(meuAgente().getAgenteId());
    }

    @Override
    @Transactional(readOnly = true)
    public TalaoModel talaoParaExtrato(UUID talaoId) {
        return taloes.buscarDoAgente(talaoId, meuAgente().getAgenteId());
    }
}
