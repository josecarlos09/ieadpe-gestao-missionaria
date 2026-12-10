package Api.Missoes.repositorys;

import Api.Missoes.models.ImportacaoModel;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface ImportacaoRepository extends JpaRepository<ImportacaoModel, UUID> {

    String RESUMO = "SELECT new Api.Missoes.repositorys.ImportacaoResumo(i.importacaoId, i.tipo, i.arquivoNome, "
            + "i.arquivoHash, i.situacao, i.colunas, i.mapeamento, i.linhasTotal, i.linhasValidas, "
            + "i.linhasDuplicadas, i.linhasErro, i.linhasImportadas, u.nome, i.criadoEm, i.concluidoEm) "
            + "FROM ImportacaoModel i LEFT JOIN i.usuario u ";

    /** Listagem sem o arquivo: carregar a entidade traria até 5 MB por importação. */
    @Query(value = RESUMO + "ORDER BY i.criadoEm DESC", countQuery = "SELECT count(i) FROM ImportacaoModel i")
    Page<ImportacaoResumo> listarResumos(Pageable pageable);

    @Query(RESUMO + "WHERE i.importacaoId = :id")
    Optional<ImportacaoResumo> resumo(UUID id);

    boolean existsByArquivoHashAndSituacaoAndImportacaoIdNot(String hash, String situacao, UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM ImportacaoModel i WHERE i.importacaoId = :id")
    Optional<ImportacaoModel> travar(UUID id);
}
