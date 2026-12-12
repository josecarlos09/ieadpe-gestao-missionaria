package Api.Missoes.configs;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Redis fora do ar (porta sem serviço): o login continua funcionando, os contadores passam para o PostgreSQL e a
 * saúde das dependências fica DEGRADADO (HTTP 200), sem derrubar a prontidão da API.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(UsuariosTeste.class)
class RedisForaIntegracaoTest {

    /** Mesmo PostgreSQL dos demais testes; Redis apontado para uma porta sem serviço. */
    @DynamicPropertySource
    static void redisFora(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", IntegracaoBase.POSTGRES::getJdbcUrl);
        registro.add("spring.datasource.username", IntegracaoBase.POSTGRES::getUsername);
        registro.add("spring.datasource.password", IntegracaoBase.POSTGRES::getPassword);
        registro.add("aplicacao.redis.habilitado", () -> "true");
        registro.add("autorizacao.jwtSecret", () -> IntegracaoBase.JWT_SECRET_TESTE);
        registro.add("spring.data.redis.host", () -> "127.0.0.1");
        registro.add("spring.data.redis.port", () -> 1);
        registro.add("spring.data.redis.timeout", () -> "200ms");
        registro.add("spring.data.redis.connect-timeout", () -> "200ms");
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Test
    void loginFuncionaComRedisParado() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        usuarios.token(mvc, u);
    }

    @Test
    void limiteContinuaValendoPeloBanco() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.PASTOR);
        String errado = "{\"login\":\"" + u.getLogin() + "\",\"senha\":\"Errada999\"}";
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON).content(errado))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON).content(errado))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void saudeDegradadaSemDerrubarProntidao() throws Exception {
        mvc.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health/dependencias")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DEGRADADO"));
    }
}
