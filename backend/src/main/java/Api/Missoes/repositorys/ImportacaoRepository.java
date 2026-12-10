package Api.Missoes.repositorys;

import Api.Missoes.models.ImportacaoModel;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface ImportacaoRepository extends JpaRepository<ImportacaoModel, UUID> {

    @EntityGraph(attributePaths = {"usuario"})
    Page<ImportacaoModel> findAllByOrderByCriadoEmDesc(Pageable pageable);

    boolean existsByArquivoHashAndSituacaoAndImportacaoIdNot(String hash, String situacao, UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM ImportacaoModel i WHERE i.importacaoId = :id")
    Optional<ImportacaoModel> travar(UUID id);
}
