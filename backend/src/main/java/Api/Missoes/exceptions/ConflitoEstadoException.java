package Api.Missoes.exceptions;

/**
 * A operação conflita com o estado atual do registro (por exemplo, excluir ou cancelar uma venda ENTREGUE,
 * cancelar uma venda já cancelada). O {@link GlobalExceptionHandler} a converte em HTTP 409 (Conflict).
 */
public class ConflitoEstadoException extends RuntimeException {

    public ConflitoEstadoException(String message) {
        super(message);
    }
}
