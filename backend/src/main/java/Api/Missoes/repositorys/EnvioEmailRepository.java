package Api.Missoes.repositorys;

import Api.Missoes.models.EnvioEmailModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface EnvioEmailRepository extends JpaRepository<EnvioEmailModel, UUID> {

    @EntityGraph(attributePaths = {"usuario"})
    Page<EnvioEmailModel> findAllByOrderByCriadoEmDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"usuario"})
    Page<EnvioEmailModel> findBySituacaoOrderByCriadoEmDesc(String situacao, Pageable pageable);
}
