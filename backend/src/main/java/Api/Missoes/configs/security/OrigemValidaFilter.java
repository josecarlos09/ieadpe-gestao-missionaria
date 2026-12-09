package Api.Missoes.configs.security;

import Api.Missoes.exceptions.ErroRecordResponse;
import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.UriComponents;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/**
 * Recusa com 403 (JSON padrão) as requisições com cabeçalho {@code Origin} malformado (VUL-05).
 *
 * <p>No Spring Framework 6.1.14, um {@code Origin} como {@code http://localhost:5173.evil.com} ou
 * {@code http://localhost:5173x} faz o {@code CorsUtils.isCorsRequest} lançar
 * {@code IllegalStateException: The port must be an integer}. A exceção acontecia dentro dos filtros, antes de
 * qualquer controller, e virava 500 em HTML com o <i>stack trace</i> no log, em qualquer rota, inclusive as
 * públicas. Qualquer pessoa conseguia gerar erros 500 e encher o log.</p>
 *
 * <p>Este filtro roda antes do Spring Security (logo depois do {@code RequisicaoIdFilter}) e confere o
 * {@code Origin} com o mesmo analisador usado pelo CORS do Spring. Uma origem válida segue normalmente (o CORS
 * decide se ela é permitida); uma malformada recebe 403, igual a uma origem não autorizada.</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class OrigemValidaFilter extends OncePerRequestFilter {

    private static final Logger logger = LogManager.getLogger(OrigemValidaFilter.class);

    // esquema://host[:porta], host com letras, números, ponto e hífen, ou IPv6 entre colchetes.
    private static final Pattern ORIGEM = Pattern.compile(
            "^[A-Za-z][A-Za-z0-9+.\\-]*://(\\[[0-9A-Fa-f:.]+]|[A-Za-z0-9.\\-]+)(:\\d{1,5})?$");

    private final ObjectMapper objectMapper;

    public OrigemValidaFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String origem = request.getHeader(HttpHeaders.ORIGIN);
        if (origem != null && !origemValida(origem)) {
            // Valor recebido não vai para o log (pode conter quebras de linha); só o tamanho.
            logger.warn("Requisição recusada: cabeçalho Origin malformado ({} caracteres) em {} {}.",
                    origem.length(), request.getMethod(), request.getRequestURI());
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            objectMapper.writeValue(response.getOutputStream(), new ErroRecordResponse(
                    HttpStatus.FORBIDDEN.value(), "Origem da requisição inválida.", null));
            return;
        }
        filterChain.doFilter(request, response);
    }

    /**
     * {@code "null"} (documentos sem origem, como arquivos locais) é aceito como no CORS do Spring;
     * os demais valores precisam ser uma origem bem formada e analisável pelo Spring.
     */
    static boolean origemValida(String origem) {
        if ("null".equals(origem)) {
            return true;
        }
        if (!ORIGEM.matcher(origem).matches()) {
            return false;
        }
        try {
            UriComponents uri = UriComponentsBuilder.fromUriString(origem).build(); // Spring 7: fromOriginHeader saiu
            int porta = uri.getPort(); // mesmo ponto em que o CorsUtils falhava
            return uri.getScheme() != null && uri.getHost() != null && porta <= 65535;
        } catch (RuntimeException e) {
            return false;
        }
    }
}
