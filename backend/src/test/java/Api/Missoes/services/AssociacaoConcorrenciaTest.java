package Api.Missoes.services;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Duas pessoas entregam o mesmo talão a agentes diferentes ao mesmo tempo: só uma entrega vale. */
class AssociacaoConcorrenciaTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void associacoesConcorrentesSoUmaVence() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        String r = mvc.perform(post("/taloes").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"numero\":\"C" + UUID.randomUUID().toString().substring(0, 6) + "\",\"valorFace\":20}"))
                .andReturn().getResponse().getContentAsString();
        String talao = JsonPath.read(r, "$.id");
        UUID[] agentes = {cadastros.agente("Ana").getAgenteId(), cadastros.agente("Bia").getAgenteId()};

        CountDownLatch largada = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<Integer>> resultados = new ArrayList<>();
        for (UUID agente : agentes) {
            resultados.add(pool.submit(() -> {
                largada.await();
                return mvc.perform(post("/taloes/" + talao + "/associacao").header("Authorization", bearer(token))
                                .contentType(MediaType.APPLICATION_JSON).content("{\"agenteId\":\"" + agente + "\"}"))
                        .andReturn().getResponse().getStatus();
            }));
        }
        largada.countDown();
        List<Integer> status = new ArrayList<>();
        for (Future<Integer> f : resultados) {
            status.add(f.get(30, TimeUnit.SECONDS));
        }
        pool.shutdown();

        // A segunda a chegar vê o talão já com a outra agente: a transferência é um pedido explícito, não um empate.
        assertThat(status).containsExactlyInAnyOrder(200, 409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_associacao_talao WHERE talao_id = ?::uuid AND fim IS NULL",
                Integer.class, talao)).isEqualTo(1);
    }
}
