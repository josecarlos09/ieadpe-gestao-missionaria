package Api.Missoes.repositorys;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UsuarioRepository extends JpaRepository<UsuarioModel, UUID>, JpaSpecificationExecutor<UsuarioModel> {

    Optional<UsuarioModel> findByLoginIgnoreCase(String login);

    java.util.List<UsuarioModel> findByEmailIgnoreCase(String email);

    boolean existsByLoginIgnoreCase(String login);

    long countByPerfilAndStatus(PerfilUsuario perfil, StatusUsuario status);

    /**
     * Trava (SELECT ... FOR UPDATE) os ADMIN ativos. Usada antes de rebaixar ou inativar um ADMIN: duas requisições
     * simultâneas não conseguem, juntas, deixar o sistema sem nenhum ADMIN ativo.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM UsuarioModel u WHERE u.perfil = Api.Missoes.enums.PerfilUsuario.ADMIN "
            + "AND u.status = Api.Missoes.enums.StatusUsuario.ATIVO ORDER BY u.usuarioId")
    List<UsuarioModel> travarAdminsAtivos();
}
