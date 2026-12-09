package Api.Missoes.configs;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.Locale;
import java.util.Set;

/**
 * Recusa (400) a ordenação por campos sensíveis em qualquer listagem (VUL-06).
 *
 * <p>O parâmetro {@code sort} aceita qualquer atributo da entidade, inclusive os aninhados. Com isso,
 * {@code GET /usuarios?sort=senha} e {@code GET /fichas?sort=usuario.senha} (liberado aos quatro perfis)
 * ordenavam pelo hash da senha: um oráculo sem utilidade prática, mas indevido. O mesmo valia para a versão
 * da credencial do token.</p>
 *
 * <p>A verificação vale para todas as rotas e para qualquer nível do caminho ({@code usuario.senha}).</p>
 */
public class OrdenacaoSeguraInterceptor implements HandlerInterceptor {

    // Atributos que nunca podem ser usados para ordenar (comparação sem diferenciar maiúsculas).
    private static final Set<String> CAMPOS_PROIBIDOS = Set.of("senha", "versaocredencial");

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String[] valores = request.getParameterValues("sort");
        if (valores == null) {
            return true;
        }
        for (String valor : valores) {
            for (String parte : valor.split(",")) {
                for (String segmento : parte.strip().split("\\.")) {
                    if (CAMPOS_PROIBIDOS.contains(segmento.strip().toLowerCase(Locale.ROOT))) {
                        throw new IllegalArgumentException("CAMPO DE ORDENAÇÃO NÃO PERMITIDO: " + segmento.strip());
                    }
                }
            }
        }
        return true;
    }
}
