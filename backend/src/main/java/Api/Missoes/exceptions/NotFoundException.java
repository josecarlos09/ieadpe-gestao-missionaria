package Api.Missoes.exceptions;

/**
 * Exceção personalizada utilizada para representar situações
 * em que um recurso solicitado não é encontrado na aplicação.
 *
 * Estende {@link RuntimeException}, permitindo que seja lançada
 * sem a necessidade de declaração obrigatória na assinatura dos métodos.
 *
 * Essa exceção pode ser utilizada nas camadas de Service para
 * sinalizar que determinado registro não existe no banco de dados
 * ou que o recurso solicitado não foi localizado.
 *
 * O tratamento é realizado centralizadamente pela classe
 * {@link GlobalExceptionHandler}, que converte essa exceção
 * em uma resposta HTTP 404 (NOT_FOUND).
 *
 * Exemplos de utilização:
 * - Cliente não encontrado.
 * - Cesta básica não encontrada.
 * - Ficha não encontrada.
 * - Vendedor não encontrado.
 *
 * @author José Carlos
 * @version 1.0
 */
public class NotFoundException extends RuntimeException {

    /**
     * Constrói uma nova exceção de recurso não encontrado.
     *
     * Recebe uma mensagem descritiva que identifica o recurso
     * ou registro que não foi localizado.
     *
     * @param message mensagem que descreve o motivo da exceção.
     */
    public NotFoundException(String message) {
        super(message);
    }
}
