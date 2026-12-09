package Api.Missoes.configs;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

/**
 * Repositórios JPA com a base {@link RepositorioComDesempate} (paginação estável).
 *
 * <p>Fica numa classe à parte, e não na aplicação, para os testes {@code @WebMvcTest} continuarem sem JPA.</p>
 */
@Configuration
@EnableJpaRepositories(basePackages = "Api.Missoes.repositorys", repositoryBaseClass = RepositorioComDesempate.class)
public class RepositoriosConfig {
}
