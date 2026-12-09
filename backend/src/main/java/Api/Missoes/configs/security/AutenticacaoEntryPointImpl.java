package Api.Missoes.configs.security;

import Api.Missoes.exceptions.ErroRecordResponse;
import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Implementação personalizada de AuthenticationEntryPoint para lidar com respostas de erro de autenticação.
 *
 * <p>Esta classe intercepta tentativas de acesso sem token (ou com token inválido/expirado) e retorna
 * HTTP 401 no formato padrão de erro da API ({@link ErroRecordResponse}). Além disso, registra o erro no log.</p>
 *
 * <p>Ela é anotada com {@code @Component} para que o Spring gerencie sua instância automaticamente.</p>
 */
@Component
public class AutenticacaoEntryPointImpl implements AuthenticationEntryPoint {

    Logger logger = LogManager.getLogger(AutenticacaoEntryPointImpl.class);

    private final ObjectMapper objectMapper;

    public AutenticacaoEntryPointImpl(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * Manipula tentativas de autenticação falhas.
     *
     * @param request       O objeto HttpServletRequest que contém os detalhes da requisição.
     * @param response      O objeto HttpServletResponse usado para enviar a resposta ao cliente.
     * @param authException A exceção gerada ao falhar na autenticação.
     * @throws IOException      Se ocorrer um erro de entrada/saída ao escrever na resposta.
     * @throws ServletException Se ocorrer um erro relacionado ao servlet.
     */
    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException authException) throws IOException, ServletException {
        logger.debug("Acesso não autenticado a {}: {}", request.getRequestURI(), authException.getMessage());
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getOutputStream(), new ErroRecordResponse(
                HttpStatus.UNAUTHORIZED.value(),
                "Não autenticado: envie um token JWT válido no cabeçalho Authorization (Bearer).",
                null));
    }
}
