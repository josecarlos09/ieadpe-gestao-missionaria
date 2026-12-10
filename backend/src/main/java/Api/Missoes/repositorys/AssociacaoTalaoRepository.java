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

    boolean existsByTalaoTalaoId(UUID talaoId);

    boolean existsByTalaoTalaoIdAndAgenteAgenteId(UUID talaoId, UUID agenteId);
}
