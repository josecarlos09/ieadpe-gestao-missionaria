package Api.Missoes.specifications;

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
}
