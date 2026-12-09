package Api.Missoes.exceptions;

import java.util.Map;

/**
 * Exceção personalizada utilizada quando o perfil do usuário autenticado
 * não pode executar a alteração solicitada, mesmo tendo acesso à rota.
 *
 * <p>Exemplo: PATCH /fichas/{id} executado por VENDEDOR ou ENTREGADOR (issue #5). A regra também existe
 * no Spring Security; esta exceção garante o bloqueio na camada de serviço.</p>
 *
 * <p>O tratamento é realizado centralizadamente pela classe
 * {@link GlobalExceptionHandler}, que converte essa exceção
 * em uma resposta HTTP 403 (FORBIDDEN). Quando houver detalhes (por exemplo, campos bloqueados),
 * eles saem em {@code detalhesErro}.</p>
 *
 * @author José Carlos
 * @version 1.0
 */
public class PermissaoNegadaException extends RuntimeException {

    // Detalhes opcionais do bloqueio (campo -> motivo); pode ser nulo.
    private final Map<String, String> camposBloqueados;

    /**
     * Constrói uma nova exceção de permissão negada.
     *
     * @param message mensagem que descreve o motivo da exceção.
     * @param camposBloqueados detalhes do bloqueio (campo -> motivo), ou nulo.
     */
    public PermissaoNegadaException(String message) {
        this(message, null);
    }

    public PermissaoNegadaException(String message, Map<String, String> camposBloqueados) {
        super(message);
        this.camposBloqueados = camposBloqueados;
    }

    public Map<String, String> getCamposBloqueados() {
        return camposBloqueados;
    }
}
