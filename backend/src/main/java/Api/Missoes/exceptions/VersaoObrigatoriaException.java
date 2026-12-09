package Api.Missoes.exceptions;

/**
 * Alteração sem o cabeçalho {@code If-Match} numa rota que exige a versão lida (auditoria do banco, BD-09).
 * Tratada em {@link GlobalExceptionHandler} como HTTP 428 (Precondition Required).
 */
public class VersaoObrigatoriaException extends RuntimeException {

    public VersaoObrigatoriaException(String recurso) {
        super("Envie o cabeçalho If-Match com a versão (ETag) lida do " + recurso
                + ": sem ele, a alteração poderia apagar o que outra pessoa gravou nesse meio-tempo.");
    }
}
