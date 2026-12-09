package Api.Missoes.configs.observabilidade;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Identificador de requisição (correlation id) e registro de requisições lentas.
 *
 * <ul>
 *   <li>Lê o cabeçalho {@code X-Request-Id} enviado pelo cliente/proxy (somente letras, números, '-' e '_',
 *       até 64 caracteres, para evitar injeção de linhas no log) ou gera um UUID.</li>
 *   <li>Coloca o ID no MDC ({@code requestId}): todas as linhas de log da requisição o exibem
 *       (padrão em {@code logging.pattern.level}). O usuário autenticado é incluído pelo filtro JWT ({@code usuario}).</li>
 *   <li>Devolve o mesmo ID no cabeçalho {@code X-Request-Id} da resposta, para o front-end informar ao suporte.</li>
 *   <li>Registra no log (WARN) as requisições acima de {@code aplicacao.observabilidade.requisicao-lenta-ms}
 *       e as que terminam com erro 5xx (ERROR). As demais aparecem só em DEBUG.</li>
 * </ul>
 *
 * <p>Executa antes do Spring Security, para que os logs de autenticação também tenham o ID.</p>
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequisicaoIdFilter extends OncePerRequestFilter {

    public static final String CABECALHO = "X-Request-Id";
    public static final String MDC_REQUISICAO = "requestId";
    public static final String MDC_USUARIO = "usuario";

    private static final Logger logger = LoggerFactory.getLogger(RequisicaoIdFilter.class);
    private static final Pattern ID_VALIDO = Pattern.compile("[A-Za-z0-9_-]{1,64}");

    private final long limiteLentaMs;

    public RequisicaoIdFilter(@Value("${aplicacao.observabilidade.requisicao-lenta-ms:2000}") long limiteLentaMs) {
        this.limiteLentaMs = limiteLentaMs;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String recebido = request.getHeader(CABECALHO);
        String requisicaoId = recebido != null && ID_VALIDO.matcher(recebido).matches()
                ? recebido : UUID.randomUUID().toString();

        MDC.put(MDC_REQUISICAO, requisicaoId);
        response.setHeader(CABECALHO, requisicaoId);
        long inicio = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long duracaoMs = (System.nanoTime() - inicio) / 1_000_000;
            registrar(request, response.getStatus(), duracaoMs);
            MDC.remove(MDC_USUARIO);
            MDC.remove(MDC_REQUISICAO);
        }
    }

    private void registrar(HttpServletRequest request, int status, long duracaoMs) {
        // Somente método, rota e status: a query string pode conter dados pessoais (ex.: CPF em filtros).
        String linha = "{} {} -> {} em {} ms";
        if (status >= 500) {
            logger.error(linha, request.getMethod(), request.getRequestURI(), status, duracaoMs);
        } else if (duracaoMs >= limiteLentaMs) {
            logger.warn("Requisição lenta: " + linha, request.getMethod(), request.getRequestURI(), status, duracaoMs);
        } else {
            logger.debug(linha, request.getMethod(), request.getRequestURI(), status, duracaoMs);
        }
    }
}
