package Api.Missoes.repositorys;

import Api.Missoes.models.AssociacaoTalaoModel;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssociacaoTalaoRepository extends JpaRepository<AssociacaoTalaoModel, UUID> {

    @EntityGraph(attributePaths = {"agente", "responsavel"})
    List<AssociacaoTalaoModel> findByTalaoTalaoIdOrderByInicioDescAssociacaoIdDesc(UUID talaoId);

    Optional<AssociacaoTalaoModel> findByTalaoTalaoIdAndFimIsNull(UUID talaoId);

    /** Entregas de um agente (todas as vezes que recebeu um talão), da mais recente para a mais antiga. */
    @EntityGraph(attributePaths = {"talao"})
    List<AssociacaoTalaoModel> findTop500ByAgenteAgenteIdOrderByInicioDescAssociacaoIdDesc(UUID agenteId);

    boolean existsByTalaoTalaoId(UUID talaoId);

    boolean existsByTalaoTalaoIdAndAgenteAgenteId(UUID talaoId, UUID agenteId);
}
