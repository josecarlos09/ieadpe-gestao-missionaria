package Api.Missoes.repositorys;

import Api.Missoes.models.ImportacaoLinhaModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface ImportacaoLinhaRepository extends JpaRepository<ImportacaoLinhaModel, UUID> {

    Page<ImportacaoLinhaModel> findByImportacaoIdOrderByNumeroLinha(UUID importacaoId, Pageable pageable);

    Page<ImportacaoLinhaModel> findByImportacaoIdAndSituacaoOrderByNumeroLinha(UUID importacaoId, String situacao,
                                                                               Pageable pageable);

    List<ImportacaoLinhaModel> findByImportacaoIdAndSituacaoOrderByNumeroLinha(UUID importacaoId, String situacao);

    @Modifying
    @Query("DELETE FROM ImportacaoLinhaModel l WHERE l.importacaoId = :importacaoId")
    void apagarDaImportacao(UUID importacaoId);
}
