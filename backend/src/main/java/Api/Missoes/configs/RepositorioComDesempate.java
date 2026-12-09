package Api.Missoes.configs;

import jakarta.persistence.EntityManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.support.JpaEntityInformation;
import org.springframework.data.jpa.repository.support.SimpleJpaRepository;
import org.jspecify.annotations.Nullable;

/**
 * Base de todos os repositórios: toda listagem paginada termina a ordenação pelo identificador.
 *
 * <p>Sem o desempate, ordenar por uma coluna com valores repetidos (situação, bairro, categoria, quantidade...)
 * deixava a ordem entre os empatados por conta do banco, que pode mudar de uma consulta para outra. Cada página é
 * uma consulta, então a mesma ficha aparecia em duas páginas e outra nunca aparecia (teste de carga de 05/12/2026:
 * 942 de 3.481 contas a receber sumiam ordenando por situação). Com o id no fim, a ordem fica sempre a mesma.</p>
 */
public class RepositorioComDesempate<T, ID> extends SimpleJpaRepository<T, ID> {

    private final String atributoId;

    public RepositorioComDesempate(JpaEntityInformation<T, ?> informacao, EntityManager entityManager) {
        super(informacao, entityManager);
        this.atributoId = informacao.getIdAttribute() == null ? null : informacao.getIdAttribute().getName();
    }

    /** A mesma página com o id no fim da ordenação (se ainda não estiver nela). */
    static Pageable comDesempate(Pageable pagina, @Nullable String atributoId) {
        if (pagina == null || pagina.isUnpaged() || atributoId == null
                || pagina.getSort().getOrderFor(atributoId) != null) {
            return pagina;
        }
        return PageRequest.of(pagina.getPageNumber(), pagina.getPageSize(),
                pagina.getSort().and(Sort.by(Sort.Direction.ASC, atributoId)));
    }

    @Override
    public Page<T> findAll(Pageable pageable) {
        return super.findAll(comDesempate(pageable, atributoId));
    }

    @Override
    public Page<T> findAll(@Nullable Specification<T> spec, Pageable pageable) {
        return super.findAll(spec, comDesempate(pageable, atributoId));
    }
}
