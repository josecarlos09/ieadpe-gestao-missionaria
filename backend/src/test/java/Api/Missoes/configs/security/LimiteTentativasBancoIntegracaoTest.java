package Api.Missoes.configs.security;

import Api.Missoes.exceptions.TentativasExcedidasException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.*;

/**
 * PP-04: os contadores do limite de login ficam no PostgreSQL (V23). Duas instâncias da aplicação (réplicas)
 * somam no mesmo contador, falhas simultâneas não se perdem, o bloqueio sobrevive a um reinício e expira no prazo.
 */
class LimiteTentativasBancoIntegracaoTest extends Api.Missoes.suporte.IntegracaoBase {

    static class Relogio extends Clock {
        volatile Instant agora = Instant.parse("2026-11-29T12:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return agora; }
    }

    @Autowired ArmazenamentoTentativasBanco banco;
    @Autowired JdbcTemplate jdbc;

    final String sufixo = UUID.randomUUID().toString().substring(0, 8);
    final Relogio relogio = new Relogio();

    private LimiteTentativasLogin replica() {
        return new LimiteTentativasLogin(5, 20, 100, 15, 1440, relogio, banco);
    }

    @AfterEach
    void limpar() {
        jdbc.update("DELETE FROM tb_tentativa_login WHERE chave LIKE ?", "%" + sufixo + "%");
    }

    @Test
    void duasReplicasSomamNoMesmoContadorEOBloqueioSobreviveAoReinicio() {
        var a = replica();
        var b = replica();
        String ip = "192.0.2." + (sufixo.hashCode() & 0x7f);
        String usuario = "ana-" + sufixo;
        a.registrarFalha(ip, usuario);
        b.registrarFalha(ip, usuario);
        a.registrarFalha(ip, usuario);
        b.registrarFalha(ip, usuario);
        assertDoesNotThrow(() -> a.verificar(ip, usuario));
        b.registrarFalha(ip, usuario); // 5ª falha, em outra réplica
        assertThrows(TentativasExcedidasException.class, () -> a.verificar(ip, usuario));
        // "Reinício": uma instância nova lê o bloqueio do banco.
        assertThrows(TentativasExcedidasException.class, () -> replica().verificar(ip, usuario));
        assertDoesNotThrow(() -> replica().verificar(ip, "bruno-" + sufixo), "outro usuário do mesmo IP entra");
        relogio.agora = relogio.agora.plus(Duration.ofMinutes(15));
        assertDoesNotThrow(() -> replica().verificar(ip, usuario), "o bloqueio expira no prazo");
    }

    @Test
    void falhasSimultaneasNaoSePerdem() throws Exception {
        String usuario = "conc-" + sufixo;
        var pool = Executors.newFixedThreadPool(8);
        var largada = new CountDownLatch(1);
        try {
            List<Future<?>> tarefas = new ArrayList<>();
            for (int i = 0; i < 19; i++) {
                int n = i;
                tarefas.add(pool.submit(() -> {
                    largada.await();
                    replica().registrarFalha("198.51.100." + n, usuario); // 19 IPs diferentes: só a conta soma
                    return null;
                }));
            }
            largada.countDown();
            for (var t : tarefas) {
                t.get();
            }
        } finally {
            pool.shutdownNow();
        }
        assertEquals(19, jdbc.queryForObject("SELECT falhas FROM tb_tentativa_login WHERE chave = ?", Integer.class,
                "conta:" + usuario));
        assertDoesNotThrow(() -> replica().verificar("203.0.113.1", usuario));
        replica().registrarFalha("198.51.100.200", usuario);
        assertThrows(TentativasExcedidasException.class, () -> replica().verificar("203.0.113.1", usuario),
                "20ª falha da conta (de vários IPs) trava a conta");
    }

    @Test
    void senhaNuncaEGuardadaSoONomeEmMinusculas() {
        replica().registrarFalha("192.0.2.9", "MARIA-" + sufixo.toUpperCase());
        var chaves = jdbc.queryForList("SELECT chave FROM tb_tentativa_login WHERE chave LIKE ?", String.class,
                "%" + sufixo + "%");
        assertTrue(chaves.contains("conta:maria-" + sufixo), chaves.toString());
    }
}
