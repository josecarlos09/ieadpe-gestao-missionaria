package Api.Missoes.services;

import Api.Missoes.dtos.MeuTalaoResponseDto;
import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.AssociacaoTalaoModel;
import Api.Missoes.models.TalaoModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.UUID;

/**
 * Área do agente. O agente é sempre resolvido a partir do usuário do token: nenhuma operação recebe ID de agente.
 * Talões que o agente nunca teve respondem 404 (sem revelar se existem).
 */
public interface MeService {

    AgenteModel meuAgente();

    Page<MeuTalaoResponseDto> meusTaloes(SituacaoTalao situacao, Pageable pageable);

    MeuTalaoResponseDto meuTalao(UUID talaoId);

    /** Somente os períodos em que o talão esteve com o próprio agente. */
    List<AssociacaoTalaoModel> minhasAssociacoes(UUID talaoId);

    /** Talão (entidade) já validado como do agente, para o extrato. */
    TalaoModel talaoParaExtrato(UUID talaoId);

    org.springframework.data.domain.Page<Api.Missoes.models.PrestacaoContasModel> minhasPrestacoes(
            java.time.LocalDate desde, java.time.LocalDate ate, org.springframework.data.domain.Pageable pageable);

    Api.Missoes.dtos.MeuResumoResponseDto meuResumo();

    /** Todas as entregas de talão ao agente logado (as 500 mais recentes). */
    List<AssociacaoTalaoModel> minhasEntregas();
}
