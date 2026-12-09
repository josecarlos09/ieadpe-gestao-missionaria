package Api.Missoes.configs;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Com o Redis no ar, os contadores do limite de login ficam nele e o 6º erro seguido é bloqueado com 429. */
class RedisIntegracaoTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    StringRedisTemplate redis;

    @Test
    void cincoFalhasBloqueiamComRetryAfterEContadoresNoRedis() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        String errado = "{\"login\":\"" + u.getLogin() + "\",\"senha\":\"Errada999\"}";
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON).content(errado))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"login\":\"" + u.getLogin() + "\",\"senha\":\"" + UsuariosTeste.SENHA_PADRAO + "\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"));
        assertThat(redis.keys("*" + u.getLogin().toLowerCase() + "*")).isNotEmpty();
    }

    @Test
    void saudeDasDependenciasComRedisNoAr() throws Exception {
        mvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
        mvc.perform(get("/actuator/health/readiness")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        mvc.perform(get("/actuator/health/dependencias").header("Authorization", UsuariosTeste.bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components.db.status").value("UP"))
                .andExpect(jsonPath("$.components.redis.status").value("UP"));
    }

    @Test
    void saudeSemDetalhesParaAnonimo() throws Exception {
        mvc.perform(get("/actuator/health/dependencias")).andExpect(status().isOk())
                .andExpect(jsonPath("$.components").doesNotExist());
    }
}
