package Api.Missoes.repositorys;

import Api.Missoes.models.TokenRecuperacaoModel;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

public interface TokenRecuperacaoRepository extends JpaRepository<TokenRecuperacaoModel, UUID> {

    @EntityGraph(attributePaths = {"usuario"})
    Optional<TokenRecuperacaoModel> findByTokenHash(String tokenHash);

    long countByUsuarioUsuarioIdAndCriadoEmAfter(UUID usuarioId, LocalDateTime desde);

    @Modifying
    @Query("UPDATE TokenRecuperacaoModel t SET t.usadoEm = :quando WHERE t.usuario.usuarioId = :usuario "
            + "AND t.usadoEm IS NULL")
    int invalidarDoUsuario(UUID usuario, LocalDateTime quando);
}
