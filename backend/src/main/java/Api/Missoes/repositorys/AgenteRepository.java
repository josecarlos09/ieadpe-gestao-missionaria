package Api.Missoes.repositorys;

import Api.Missoes.models.AgenteModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface AgenteRepository extends JpaRepository<AgenteModel, UUID>, JpaSpecificationExecutor<AgenteModel> {

    @Override
    @EntityGraph(attributePaths = {"area", "congregacao", "usuario"})
    Page<AgenteModel> findAll(Specification<AgenteModel> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"area", "congregacao", "usuario"})
    Optional<AgenteModel> findById(UUID id);

    @EntityGraph(attributePaths = {"area", "congregacao", "usuario"})
    Optional<AgenteModel> findByUsuarioUsuarioId(UUID usuarioId);

    boolean existsByCpf(String cpf);

    boolean existsByCpfAndAgenteIdNot(String cpf, UUID agenteId);

    @Query(value = "SELECT count(*) FROM tb_talao WHERE agente_atual_id = :agenteId", nativeQuery = true)
    long contarTaloesComAgente(UUID agenteId);

    @Query(value = "SELECT EXISTS (SELECT 1 FROM tb_associacao_talao WHERE agente_id = :agenteId)", nativeQuery = true)
    boolean possuiHistorico(UUID agenteId);
}
