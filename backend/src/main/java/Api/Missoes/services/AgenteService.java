package Api.Missoes.services;

import Api.Missoes.dtos.AcessoAgenteRecordDto;
import Api.Missoes.dtos.AgenteRecordDto;
import Api.Missoes.enums.SituacaoAgente;
import Api.Missoes.models.AgenteModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.Optional;
import java.util.UUID;

public interface AgenteService {

    Page<AgenteModel> listar(Specification<AgenteModel> filtro, Pageable pageable);

    AgenteModel buscarPorId(UUID agenteId);

    /** Agente vinculado ao usuário (área do agente, /me). */
    Optional<AgenteModel> buscarPorUsuario(UUID usuarioId);

    /** Congregação e área precisam estar ativas; com {@code dto.acesso()} cria o usuário AGENTE junto. */
    AgenteModel criar(AgenteRecordDto dto);

    /** Ignora {@code dto.acesso()}: o acesso é criado por {@link #criarAcesso}. */
    AgenteModel atualizar(UUID agenteId, long versaoEsperada, AgenteRecordDto dto);

    /** Inativar exige que o agente não tenha talão em mãos; o usuário dele acompanha a situação. */
    AgenteModel alterarSituacao(UUID agenteId, SituacaoAgente situacao);

    AgenteModel criarAcesso(UUID agenteId, AcessoAgenteRecordDto dto);

    /** Só sem histórico de talões; com histórico, o caminho é inativar (409). */
    void excluir(UUID agenteId);
}
