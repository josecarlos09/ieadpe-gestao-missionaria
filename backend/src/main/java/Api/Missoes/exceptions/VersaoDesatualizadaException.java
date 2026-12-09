package Api.Missoes.exceptions;

/**
 * Exceção lançada quando o cliente da API envia {@code If-Match} com uma versão
 * do registro que não é mais a atual: outra operação alterou o registro depois
 * que ele foi lido.
 *
 * <p>O {@link GlobalExceptionHandler} a converte em HTTP 412 (Precondition Failed),
 * informando a versão enviada e a atual para que o registro seja recarregado.</p>
 */
public class VersaoDesatualizadaException extends RuntimeException {

    private final Long versaoEnviada;
    private final Long versaoAtual;

    public VersaoDesatualizadaException(String recurso, Long versaoEnviada, Long versaoAtual) {
        super("O registro de " + recurso + " foi alterado por outra operação depois que você o carregou. "
                + "Recarregue os dados e repita a alteração.");
        this.versaoEnviada = versaoEnviada;
        this.versaoAtual = versaoAtual;
    }

    public Long getVersaoEnviada() {
        return versaoEnviada;
    }

    public Long getVersaoAtual() {
        return versaoAtual;
    }
}
