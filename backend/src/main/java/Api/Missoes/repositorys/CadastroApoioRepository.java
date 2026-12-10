package Api.Missoes.repositorys;

import Api.Missoes.models.CadastroApoioModel;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.repository.NoRepositoryBean;

import java.util.UUID;

@NoRepositoryBean
public interface CadastroApoioRepository<T extends CadastroApoioModel>
        extends JpaRepository<T, UUID>, JpaSpecificationExecutor<T> {

    boolean existsByNomeIgnoreCase(String nome);

    boolean existsByNomeIgnoreCaseAndIdNot(String nome, UUID id);
}
