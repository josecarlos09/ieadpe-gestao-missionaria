package Api.Missoes.services;

import Api.Missoes.dtos.TalaoRecordDto;
import Api.Missoes.enums.MotivoFimAssociacao;
import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.models.AssociacaoTalaoModel;
import Api.Missoes.models.TalaoModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.List;
import java.util.UUID;

public interface TalaoService {

    Page<TalaoModel> listar(Specification<TalaoModel> filtro, Pageable pageable);

    TalaoModel buscarPorId(UUID talaoId);

    TalaoModel criar(TalaoRecordDto dto);

    /** Número e valor só mudam enquanto o talão nunca foi entregue; observações sempre. */
    TalaoModel atualizar(UUID talaoId, long versaoEsperada, TalaoRecordDto dto);

    /** DISPONIVEL ↔ INATIVO. */
    TalaoModel alterarAtivo(UUID talaoId, boolean ativo);

    /** Entrega ao agente; se já estiver com outro, transfere somente com {@code transferir}. */
    TalaoModel associar(UUID talaoId, UUID agenteId, boolean transferir);

    TalaoModel encerrarAssociacao(UUID talaoId, MotivoFimAssociacao motivo);

    /** Associações do talão, da mais recente para a mais antiga. */
    List<AssociacaoTalaoModel> historico(UUID talaoId);

    void excluir(UUID talaoId);

    /** Talões que o agente tem ou já teve. */
    Page<TalaoModel> listarDoAgente(UUID agenteId, SituacaoTalao situacao, Pageable pageable);

    /** Talão visível ao agente (tem ou teve); senão 404, sem revelar se existe. */
    TalaoModel buscarDoAgente(UUID talaoId, UUID agenteId);
}
