package Api.Missoes.configs.saude;

import org.junit.jupiter.api.Test;
import org.springframework.boot.health.contributor.Status;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.RedisConnectionFailureException;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Saúde com prazo (01/12/2026): Redis lento ou fora é DEGRADADO (não DOWN) e volta a UP sozinho; banco fora ou
 * sem resposta é DOWN; nenhuma checagem passa do prazo.
 */
class SaudeIndicadoresTest {

    /** Redis simulado: o PING demora o tempo pedido, falha ou responde na hora. */
    static RedisConnectionFactory redis(AtomicReference<Object> comportamento) {
        var fabrica = mock(RedisConnectionFactory.class);
        var conexao = mock(RedisConnection.class);
        when(fabrica.getConnection()).thenReturn(conexao);
        when(conexao.ping()).thenAnswer(x -> {
            Object c = comportamento.get();
            if (c instanceof Duration d) {
                Thread.sleep(d.toMillis());
            } else if (c instanceof RuntimeException e) {
                throw e;
            }
            return "PONG";
        });
        return fabrica;
    }

    @Test
    void redisNormalEhUp() {
        var c = new AtomicReference<Object>("ok");
        try (var indicador = new RedisSaudeIndicator(redis(c), 300)) {
            var saude = indicador.health();
            assertEquals(Status.UP, saude.getStatus());
            assertTrue(saude.getDetails().containsKey("tempoMs"));
        }
    }

    @Test
    void redisLentoViraDegradadoDentroDoPrazoSemTravarOHealthCheck() {
        var c = new AtomicReference<Object>(Duration.ofSeconds(5));
        try (var indicador = new RedisSaudeIndicator(redis(c), 300)) {
            long inicio = System.nanoTime();
            var saude = indicador.health();
            long ms = (System.nanoTime() - inicio) / 1_000_000;
            assertEquals(StatusSaude.DEGRADADO, saude.getStatus());
            assertEquals("sem resposta em 300 ms", saude.getDetails().get("motivo"));
            assertTrue(ms < 1500, "a checagem respeitou o prazo (levou " + ms + " ms)");
            // Enquanto o PING anterior não volta, a próxima consulta responde na hora, sem empilhar espera.
            inicio = System.nanoTime();
            assertEquals(StatusSaude.DEGRADADO, indicador.health().getStatus());
            assertTrue((System.nanoTime() - inicio) / 1_000_000 < 200);
        }
    }

    @Test
    void redisForaViraDegradadoEVoltaAUpSozinho() throws Exception {
        var c = new AtomicReference<Object>(new RedisConnectionFailureException("Connection refused"));
        try (var indicador = new RedisSaudeIndicator(redis(c), 300)) {
            var fora = indicador.health();
            assertEquals(StatusSaude.DEGRADADO, fora.getStatus());
            assertEquals("indisponível (RedisConnectionFailureException)", fora.getDetails().get("motivo"));
            c.set("ok");
            assertEquals(Status.UP, indicador.health().getStatus(), "recupera sem reiniciar a aplicação");
        }
    }

    @Test
    void redisLentoQueVoltaRecuperaDepoisQueOPingAnteriorTermina() throws Exception {
        var c = new AtomicReference<Object>(Duration.ofMillis(600));
        try (var indicador = new RedisSaudeIndicator(redis(c), 200)) {
            assertEquals(StatusSaude.DEGRADADO, indicador.health().getStatus());
            c.set("ok");
            Thread.sleep(700); // o PING lento termina
            assertEquals(Status.UP, indicador.health().getStatus());
        }
    }

    @Test
    void degradadoFicaEntreDownEUpNaOrdemConfigurada() {
        // application.yaml: management.endpoint.health.status.order=DOWN,OUT_OF_SERVICE,DEGRADADO,UNKNOWN,UP
        var agregador = new org.springframework.boot.health.actuate.endpoint.SimpleStatusAggregator(
                "DOWN", "OUT_OF_SERVICE", "DEGRADADO", "UNKNOWN", "UP");
        assertEquals(StatusSaude.DEGRADADO, agregador.getAggregateStatus(java.util.Set.of(Status.UP, StatusSaude.DEGRADADO)));
        assertEquals(Status.DOWN, agregador.getAggregateStatus(java.util.Set.of(Status.DOWN, StatusSaude.DEGRADADO)));
    }

    // ---------------- PostgreSQL ----------------

    static DataSource banco(AtomicReference<Object> comportamento) throws SQLException {
        var ds = mock(DataSource.class);
        var conexao = mock(Connection.class);
        when(ds.getConnection()).thenAnswer(x -> {
            Object c = comportamento.get();
            if (c instanceof Duration d) {
                Thread.sleep(d.toMillis());
            } else if (c instanceof SQLException e) {
                throw e;
            }
            return conexao;
        });
        when(conexao.isValid(anyInt())).thenReturn(true);
        return ds;
    }

    @Test
    void bancoNormalEhUp() throws Exception {
        try (var indicador = new BancoSaudeIndicator(banco(new AtomicReference<>("ok")), 500)) {
            assertEquals(Status.UP, indicador.health().getStatus());
        }
    }

    @Test
    void bancoForaEhDownEVoltaSozinho() throws Exception {
        var c = new AtomicReference<Object>(new SQLException("Connection refused"));
        try (var indicador = new BancoSaudeIndicator(banco(c), 500)) {
            var fora = indicador.health();
            assertEquals(Status.DOWN, fora.getStatus());
            assertEquals("indisponível (SQLException)", fora.getDetails().get("motivo"));
            c.set("ok");
            assertEquals(Status.UP, indicador.health().getStatus());
        }
    }

    @Test
    void bancoSemRespostaEhDownNoPrazoEmVezDeEsperarOPool() throws Exception {
        var c = new AtomicReference<Object>(Duration.ofSeconds(5));
        try (var indicador = new BancoSaudeIndicator(banco(c), 300)) {
            long inicio = System.nanoTime();
            var saude = indicador.health();
            assertEquals(Status.DOWN, saude.getStatus());
            assertEquals("sem resposta em 300 ms", saude.getDetails().get("motivo"));
            assertTrue((System.nanoTime() - inicio) / 1_000_000 < 1500);
        }
    }

    @Test
    void verificacaoQueFalhaNaoDeixaATravaPresa() {
        try (var v = new VerificacaoComPrazo("t", Duration.ofMillis(300))) {
            var r = v.executar(() -> {
                throw new IllegalStateException("x");
            });
            assertFalse(r.ok());
            assertFalse(r.semResposta());
            assertInstanceOf(IllegalStateException.class, r.erro());
            assertTrue(v.executar(() -> 1).ok(), "a verificação seguinte roda normalmente");
        }
    }
}
