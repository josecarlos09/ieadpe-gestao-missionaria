package Api.Missoes.configs;

import net.kaczmarzyk.spring.data.jpa.web.SpecificationArgumentResolver;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.data.web.config.EnableSpringDataWebSupport;
import org.springframework.data.web.config.PageableHandlerMethodArgumentResolverCustomizer;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;

import static org.springframework.data.web.config.EnableSpringDataWebSupport.PageSerializationMode.VIA_DTO;

/**
 * Configuração dos resolvedores de argumentos (filtros dinâmicos e paginação).
 *
 * <p>A configuração de CORS saiu daqui e foi para {@code WebSecurityConfigurations}
 * (bean CorsConfigurationSource usado pelo Spring Security), para que exista um único ponto de configuração.</p>
 *
 * <p>Limite de itens por página (issue #3): o {@code @EnableSpringDataWebSupport} registra o resolver do Spring Data
 * e faz o Spring Boot desligar a configuração automática dele, por isso a propriedade
 * {@code spring.data.web.pageable.max-page-size} não era aplicada e {@code ?size=500} devolvia 500 itens.
 * Agora o limite é aplicado aqui, no mesmo método, tanto ao resolver registrado manualmente quanto ao resolver
 * do Spring Data, de modo que qualquer um dos dois que atenda a requisição respeite o máximo de 20 (antes 100: carga desnecessária no banco).</p>
 */
@Configuration
@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO) // Configuração de serialização de paginação a nivel global
public class ResolverConfig implements WebMvcConfigurer {

    // Limite de itens por página (lido de spring.data.web.pageable.max-page-size; padrão 20).
    private final int maxPageSize;

    public ResolverConfig(@Value("${spring.data.web.pageable.max-page-size:20}") int maxPageSize) {
        this.maxPageSize = maxPageSize;
    }

    // Configuração de paginação a nivel de classe.
    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> argumentResolvers){
        // Uso da dependência do Specification.
        argumentResolvers.add(new SpecificationArgumentResolver());
        var pageableResolver = new PageableHandlerMethodArgumentResolver(); // Paginação a nivel global
        configurarPaginacao(pageableResolver, maxPageSize);
        argumentResolvers.add(pageableResolver);
    }

    // Ordenação por campos sensíveis (senha) é recusada em todas as rotas .
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new OrdenacaoSeguraInterceptor());
    }

    /**
     * Aplica a mesma configuração ao resolver de paginação registrado pelo {@code @EnableSpringDataWebSupport}.
     */
    @Bean
    public PageableHandlerMethodArgumentResolverCustomizer pageableResolverCustomizer() {
        return pageableResolver -> configurarPaginacao(pageableResolver, maxPageSize);
    }

    /**
     * Configuração única da paginação: página inicial, tamanho padrão e limite de itens por página.
     */
    static void configurarPaginacao(PageableHandlerMethodArgumentResolver pageableResolver, int maxPageSize) {
        // Inicia na página 0 e exibe até 10 elementos por página. A ordenação padrão de cada recurso
        // é definida no controller (@PageableDefault). Antes o fallback ordenava por "usuarioId",
        // campo que só existe em usuário e quebraria a consulta dos demais recursos.
        pageableResolver.setFallbackPageable(PageRequest.of(0, 10));
        // Limite de itens por página: ?size=500 devolve page.size = 20.
        pageableResolver.setMaxPageSize(maxPageSize);
    }
}
