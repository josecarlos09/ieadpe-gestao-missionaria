package Api.Missoes.configs;

import Api.Missoes.exceptions.ErroRecordResponse;
import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Recusa com 400, para todas as rotas, parâmetros de consulta (e o caminho) com o caractere NUL
 * (U+0000 ou {@code %00}). No corpo JSON a mesma regra é aplicada por {@link TextoEntradaDeserializer}.
 * O PostgreSQL não aceita NUL em texto: sem este filtro o valor chegaria ao banco e voltaria como erro genérico.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
public class EntradaSemCaractereNulFilter extends OncePerRequestFilter {

    static final String MENSAGEM = "Requisição inválida: o caractere de controle NUL (\\u0000) não é permitido em textos.";

    private final ObjectMapper objectMapper;

    public EntradaSemCaractereNulFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        Map<String, String> erros = new LinkedHashMap<>();
        String uri = request.getRequestURI();
        if (uri != null && (uri.indexOf(TextoEntradaDeserializer.NUL) >= 0 || uri.toLowerCase(Locale.ROOT).contains("%00"))) {
            erros.put("caminho", "O caminho da requisição contém o caractere NUL.");
        }
        request.getParameterMap().forEach((nome, valores) -> {
            boolean contemNul = nome.indexOf(TextoEntradaDeserializer.NUL) >= 0;
            for (String valor : valores) {
                contemNul |= valor != null && valor.indexOf(TextoEntradaDeserializer.NUL) >= 0;
            }
            if (contemNul) {
                erros.put(nome.replace(TextoEntradaDeserializer.NUL, '?'), "O parâmetro contém o caractere NUL (\\u0000).");
            }
        });
        if (!erros.isEmpty()) {
            response.setStatus(HttpStatus.BAD_REQUEST.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            objectMapper.writeValue(response.getOutputStream(),
                    new ErroRecordResponse(HttpStatus.BAD_REQUEST.value(), MENSAGEM, erros));
            return;
        }
        filterChain.doFilter(request, response);
    }
}
