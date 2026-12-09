package Api.Missoes.repositorys;

import Api.Missoes.models.AuditoriaModel;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.repository.Repository;

import java.util.Optional;
import java.util.UUID;

/**
 * Trilha de auditoria: somente inserção e consulta. Não estende JpaRepository para não expor exclusão.
 */
public interface AuditoriaRepository extends Repository<AuditoriaModel, UUID>, JpaSpecificationExecutor<AuditoriaModel> {

    AuditoriaModel save(AuditoriaModel registro);

    Optional<AuditoriaModel> findById(UUID id);
}
