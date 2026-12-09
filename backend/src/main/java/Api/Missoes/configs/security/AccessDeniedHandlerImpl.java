package Api.Missoes.configs.security;


import Api.Missoes.exceptions.ErroRecordResponse;
import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Component
public class AccessDeniedHandlerImpl implements AccessDeniedHandler {

    private final ObjectMapper objectMapper;

    public AccessDeniedHandlerImpl(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * Método chamado automaticamente quando um usuário autenticado tenta acessar
     * um recurso que o seu perfil não permite.
     *
     * <p>Responde HTTP 403 no formato padrão de erro da API (antes a resposta não tinha corpo).</p>
     *
     * @param request O objeto HttpServletRequest da requisição.
     * @param response O objeto HttpServletResponse da resposta.
     * @param accessDeniedException A exceção que representa o acesso negado.
     * @throws IOException Se ocorrer um erro de entrada/saída.
     * @throws ServletException Se ocorrer um erro na manipulação do servlet.
     */
    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, org.springframework.security.access.AccessDeniedException accessDeniedException) throws IOException, ServletException {
        response.setStatus(HttpStatus.FORBIDDEN.value()); // Define o status HTTP 403 (Proibido)
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getOutputStream(), new ErroRecordResponse(
                HttpStatus.FORBIDDEN.value(),
                "Acesso negado: seu perfil não tem permissão para esta operação.",
                null));
    }
}
