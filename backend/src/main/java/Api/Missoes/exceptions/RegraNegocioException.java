package Api.Missoes.exceptions;

/**
 * Exceção para requisições bem formadas que violam uma regra de negócio
 * (por exemplo, venda para cliente BLOQUEADO).
 *
 * <p>O {@link GlobalExceptionHandler} a converte em HTTP 422 (Unprocessable Entity):
 * os dados chegaram no formato certo, mas a operação não é permitida no estado atual.</p>
 */
public class RegraNegocioException extends RuntimeException {

    public RegraNegocioException(String message) {
        super(message);
    }
}
