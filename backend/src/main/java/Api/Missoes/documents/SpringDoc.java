package Api.Missoes.documents;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Documentação OpenAPI (Swagger). Disponível somente com SWAGGER_ENABLED=true (perfil de desenvolvimento):
 * {@code /missoes/swagger-ui/index.html}.
 */
@Configuration
public class SpringDoc {

    @Bean
    public OpenAPI customOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("API — Sistema de Missões IEADPE Caruaru")
                        .version("Fase 1")
                        .description("""
                                API do Sistema de Gestão do Departamento de Missões da Assembleia de Deus em \
                                Pernambuco, Filial Caruaru. Autenticação por token JWT (POST /autenticacao/login); \
                                erros no formato { codigoErro, mensagemErro, detalhesErro }.
                                """))
                // Permite informar o token JWT no botão "Authorize" do Swagger UI.
                .components(new Components().addSecuritySchemes("bearerAuth", new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
    }
}
