package Api.Missoes.repositorys;

import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.models.TalaoModel;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

public interface TalaoRepository extends JpaRepository<TalaoModel, UUID>, JpaSpecificationExecutor<TalaoModel> {

    @Override
    @EntityGraph(attributePaths = {"agenteAtual"})
    Page<TalaoModel> findAll(Specification<TalaoModel> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"agenteAtual"})
    Optional<TalaoModel> findById(UUID id);

    /** SELECT ... FOR UPDATE: entregas simultâneas do mesmo talão ficam em fila. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM TalaoModel t WHERE t.talaoId = :id")
    Optional<TalaoModel> travar(UUID id);

    boolean existsByNumeroAndValorFace(String numero, BigDecimal valorFace);

    boolean existsByNumeroAndValorFaceAndTalaoIdNot(String numero, BigDecimal valorFace, UUID talaoId);

    /** Talões que o agente tem ou já teve (por associação). */
    @EntityGraph(attributePaths = {"agenteAtual"})
    @Query(value = "SELECT t FROM TalaoModel t WHERE EXISTS (SELECT 1 FROM AssociacaoTalaoModel a "
            + "WHERE a.talao = t AND a.agente.agenteId = :agenteId) AND (:situacao IS NULL OR t.situacao = :situacao)",
            countQuery = "SELECT count(t) FROM TalaoModel t WHERE EXISTS (SELECT 1 FROM AssociacaoTalaoModel a "
                    + "WHERE a.talao = t AND a.agente.agenteId = :agenteId) AND (:situacao IS NULL OR t.situacao = :situacao)")
    Page<TalaoModel> doAgente(UUID agenteId, SituacaoTalao situacao, Pageable pageable);
}
