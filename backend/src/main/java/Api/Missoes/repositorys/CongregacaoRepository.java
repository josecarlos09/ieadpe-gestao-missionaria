package Api.Missoes.repositorys;

import Api.Missoes.models.CongregacaoModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.Optional;
import java.util.UUID;

/** A área vem junto (uma consulta só): a listagem e o detalhe sempre mostram a área da congregação. */
public interface CongregacaoRepository extends CadastroApoioRepository<CongregacaoModel> {

    @Override
    @EntityGraph(attributePaths = "area")
    Page<CongregacaoModel> findAll(Specification<CongregacaoModel> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = "area")
    Optional<CongregacaoModel> findById(UUID id);
}
