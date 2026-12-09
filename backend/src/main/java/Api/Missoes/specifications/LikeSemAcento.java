package Api.Missoes.specifications;

import Api.Missoes.utils.TextoBusca;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import net.kaczmarzyk.spring.data.jpa.domain.PathSpecification;
import net.kaczmarzyk.spring.data.jpa.domain.WithoutTypeConversion;
import net.kaczmarzyk.spring.data.jpa.utils.QueryContext;

import java.util.List;
import java.util.Objects;

/**
 * Pesquisa parcial por palavras, sem diferenciar acentos nem maiúsculas (26/11/2026).
 *
 * <p>{@code ?nomeCliente=jose carlos} encontra "José Carlos Pereira": cada palavra digitada precisa aparecer no
 * campo (em qualquer posição), comparando {@code f_sem_acento(campo)} (função IMMUTABLE da V13, coberta por índice
 * trigram) com a palavra normalizada por {@link TextoBusca}. Sem palavras (texto em branco), o filtro não restringe.</p>
 *
 * <p>Substitui o {@code LikeIgnoreCase} nos campos de nome e descrição; o contrato da API não muda (mesmos
 * parâmetros), só passa a encontrar também quem digita sem acento.</p>
 */
public class LikeSemAcento<T> extends PathSpecification<T> implements WithoutTypeConversion {

    private static final long serialVersionUID = 1L;
    private static final char ESCAPE = '\\';

    private final List<String> palavras;

    public LikeSemAcento(QueryContext queryContext, String path, String... args) {
        super(queryContext, path);
        if (args == null || args.length != 1) {
            throw new IllegalArgumentException("O filtro de texto aceita um único valor.");
        }
        this.palavras = TextoBusca.palavras(args[0]);
    }

    @Override
    public Predicate toPredicate(Root<T> root, CriteriaQuery<?> query, CriteriaBuilder cb) {
        Expression<String> campo = cb.function("f_sem_acento", String.class, this.<String>path(root));
        Predicate[] condicoes = palavras.stream()
                .map(palavra -> cb.like(campo, TextoBusca.contem(palavra, ESCAPE), ESCAPE))
                .toArray(Predicate[]::new);
        return condicoes.length == 0 ? cb.conjunction() : cb.and(condicoes);
    }

    @Override
    public boolean equals(Object outro) {
        return super.equals(outro) && outro instanceof LikeSemAcento<?> o && Objects.equals(palavras, o.palavras);
    }

    @Override
    public int hashCode() {
        return Objects.hash(super.hashCode(), palavras);
    }
}
