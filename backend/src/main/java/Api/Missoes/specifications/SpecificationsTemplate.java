package Api.Missoes.specifications;

import Api.Missoes.models.AuditoriaModel;
import Api.Missoes.models.UsuarioModel;
import net.kaczmarzyk.spring.data.jpa.domain.Equal;
import net.kaczmarzyk.spring.data.jpa.domain.LikeIgnoreCase;
import net.kaczmarzyk.spring.data.jpa.web.annotation.And;
import net.kaczmarzyk.spring.data.jpa.web.annotation.OnTypeMismatch;
import net.kaczmarzyk.spring.data.jpa.web.annotation.Spec;
import org.springframework.data.jpa.domain.Specification;

/**
 * Filtros dinâmicos das listagens (specification-arg-resolver), um por recurso.
 *
 * <p>Cada interface declara os parâmetros aceitos na query string e como são comparados. Textos usam
 * {@link LikeSemAcento} ("jose" encontra "José"); filtros enum usam {@code onTypeMismatch = EXCEPTION}, de modo que
 * um valor inexistente responde 400 com os valores permitidos (tratado no GlobalExceptionHandler).</p>
 */
public final class SpecificationsTemplate {

    private SpecificationsTemplate() {
    }

    /** {@code GET /usuarios?nome=&login=&perfil=&status=} */
    @And({
            @Spec(path = "nome", spec = LikeSemAcento.class),
            @Spec(path = "login", spec = LikeIgnoreCase.class),
            @Spec(path = "perfil", spec = Equal.class, onTypeMismatch = OnTypeMismatch.EXCEPTION),
            @Spec(path = "status", spec = Equal.class, onTypeMismatch = OnTypeMismatch.EXCEPTION)
    })
    public interface UsuarioSpec extends Specification<UsuarioModel> {
    }

    /** {@code GET /auditoria?usuarioLogin=&operacao=&entidade=&registroId=} (período: parâmetros desde/ate). */
    @And({
            @Spec(path = "usuarioLogin", spec = LikeIgnoreCase.class),
            @Spec(path = "operacao", spec = Equal.class, onTypeMismatch = OnTypeMismatch.EXCEPTION),
            @Spec(path = "entidade", spec = Equal.class),
            @Spec(path = "registroId", spec = Equal.class)
    })
    public interface AuditoriaSpec extends Specification<AuditoriaModel> {
    }

    /** {@code GET /areas?nome=&ativo=} */
    @And({
            @Spec(path = "nome", spec = LikeSemAcento.class),
            @Spec(path = "ativo", spec = Equal.class, onTypeMismatch = OnTypeMismatch.EXCEPTION)
    })
    public interface AreaSpec extends Specification<Api.Missoes.models.AreaModel> {
    }

    /** {@code GET /congregacoes?nome=&ativo=} */
    @And({
            @Spec(path = "nome", spec = LikeSemAcento.class),
            @Spec(path = "ativo", spec = Equal.class, onTypeMismatch = OnTypeMismatch.EXCEPTION)
    })
    public interface CongregacaoSpec extends Specification<Api.Missoes.models.CongregacaoModel> {
    }
}
