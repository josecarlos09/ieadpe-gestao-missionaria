package Api.Missoes.repositorys;

import Api.Missoes.models.PrestacaoContasModel;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PrestacaoContasRepository extends JpaRepository<PrestacaoContasModel, UUID>,
        JpaSpecificationExecutor<PrestacaoContasModel> {

    @Override
    @EntityGraph(attributePaths = {"talao", "agente", "congregacao", "area", "registradoPor", "estornadaPor"})
    Page<PrestacaoContasModel> findAll(Specification<PrestacaoContasModel> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"talao", "agente", "congregacao", "area", "registradoPor", "estornadaPor"})
    List<PrestacaoContasModel> findAll(Specification<PrestacaoContasModel> spec);

    @Override
    @EntityGraph(attributePaths = {"talao", "agente", "congregacao", "area", "registradoPor", "estornadaPor"})
    Optional<PrestacaoContasModel> findById(UUID id);

    /** SELECT ... FOR UPDATE: dois estornos simultâneos da mesma prestação ficam em fila. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PrestacaoContasModel p WHERE p.prestacaoId = :id")
    Optional<PrestacaoContasModel> travar(UUID id);

    List<PrestacaoContasModel> findByTalaoTalaoIdOrderByDataPrestacaoAscRegistradoEmAsc(UUID talaoId);

    boolean existsByTalaoTalaoIdAndEstornadaFalseAndFinalizaTalaoTrueAndPrestacaoIdNot(UUID talaoId, UUID id);
}
