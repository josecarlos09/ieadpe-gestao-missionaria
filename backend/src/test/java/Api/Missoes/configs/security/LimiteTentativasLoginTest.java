package Api.Missoes.configs.security;

import Api.Missoes.exceptions.TentativasExcedidasException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

/**
 * VUL-04: limite de tentativas de login com senha errada.
 */
class LimiteTentativasLoginTest {

    // Relógio que o teste pode avançar.
    static class RelogioManual extends Clock {
        Instant agora = Instant.parse("2026-11-20T12:00:00Z");

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return agora; }
        void avancar(Duration d) { agora = agora.plus(d); }
    }

    final RelogioManual relogio = new RelogioManual();
    final LimiteTentativasLogin limite = new LimiteTentativasLogin(5, 20, 15, relogio);

    @Test
    void cincoFalhasBloqueiamOUsuarioNaqueleIp() {
        for (int i = 0; i < 4; i++) {
            limite.verificar("10.0.0.1", "ana");
            limite.registrarFalha("10.0.0.1", "ana");
        }
        limite.verificar("10.0.0.1", "ana"); // 4 falhas: ainda pode tentar
        limite.registrarFalha("10.0.0.1", "ana");

        var erro = assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.1", "ana"));
        assertEquals(900, erro.getSegundosParaNovaTentativa());
        // Maiúsculas e espaços não contornam o limite.
        assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.1", " ANA "));
    }

    @Test
    void bloqueioNaoAtingeOMesmoUsuarioEmOutroIpNemOutroUsuario() {
        for (int i = 0; i < 5; i++) {
            limite.registrarFalha("10.0.0.1", "ana");
        }
        assertDoesNotThrow(() -> limite.verificar("10.0.0.2", "ana"));
        assertDoesNotThrow(() -> limite.verificar("10.0.0.1", "bruno"));
    }

    @Test
    void bloqueioExpiraDepoisDoTempoConfigurado() {
        for (int i = 0; i < 5; i++) {
            limite.registrarFalha("10.0.0.1", "ana");
        }
        relogio.avancar(Duration.ofMinutes(14));
        var erro = assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.1", "ana"));
        assertEquals(60, erro.getSegundosParaNovaTentativa());
        relogio.avancar(Duration.ofMinutes(1));
        assertDoesNotThrow(() -> limite.verificar("10.0.0.1", "ana"));
    }

    @Test
    void falhasForaDaJanelaNaoSeAcumulam() {
        for (int i = 0; i < 4; i++) {
            limite.registrarFalha("10.0.0.1", "ana");
        }
        relogio.avancar(Duration.ofMinutes(16));
        limite.registrarFalha("10.0.0.1", "ana");
        assertDoesNotThrow(() -> limite.verificar("10.0.0.1", "ana"));
    }

    @Test
    void loginCorretoZeraAsFalhasDoUsuario() {
        for (int i = 0; i < 4; i++) {
            limite.registrarFalha("10.0.0.1", "ana");
        }
        limite.registrarSucesso("10.0.0.1", "ana");
        for (int i = 0; i < 4; i++) {
            limite.registrarFalha("10.0.0.1", "ana");
        }
        assertDoesNotThrow(() -> limite.verificar("10.0.0.1", "ana"));
    }

    @Test
    void vinteFalhasDoMesmoIpEmUsuariosDiferentesBloqueiamOIp() {
        for (int i = 0; i < 20; i++) {
            limite.registrarFalha("10.0.0.9", "usuario" + i);
        }
        assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.9", "qualquer"));
        assertDoesNotThrow(() -> limite.verificar("10.0.0.8", "qualquer"));
    }

    // ---------------------------------------------------------------- PP-04 (29/11/2026)

    @Test
    void falhasDoUsuarioANaoBloqueiamOUsuarioBDoMesmoIp() {
        for (int i = 0; i < 5; i++) {
            limite.registrarFalha("10.0.0.1", "ana");
        }
        assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.1", "ana"));
        assertDoesNotThrow(() -> limite.verificar("10.0.0.1", "bruno"), "o colega no mesmo IP continua entrando");
    }

    @Test
    void ataqueDistribuidoContraUmaContaBloqueiaSoEssaConta() {
        // 20 falhas contra "ana", cada uma de um IP diferente (nenhum par usuário+IP chega a 5).
        for (int i = 0; i < 20; i++) {
            limite.registrarFalha("198.51.100." + i, "ana");
        }
        assertThrows(TentativasExcedidasException.class, () -> limite.verificar("203.0.113.50", "ana"),
                "a conta fica travada de qualquer IP");
        assertDoesNotThrow(() -> limite.verificar("203.0.113.50", "bruno"), "as demais contas seguem entrando");
    }

    @Test
    void bloqueioProgressivoDobraACadaNovoBloqueio() {
        for (int i = 0; i < 5; i++) {
            limite.registrarFalha("10.0.0.2", "carla");
        }
        var primeiro = assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.2", "carla"));
        assertEquals(15 * 60, primeiro.getSegundosParaNovaTentativa());
        relogio.avancar(Duration.ofMinutes(15));
        for (int i = 0; i < 5; i++) {
            limite.registrarFalha("10.0.0.2", "carla");
        }
        var segundo = assertThrows(TentativasExcedidasException.class, () -> limite.verificar("10.0.0.2", "carla"));
        assertEquals(30 * 60, segundo.getSegundosParaNovaTentativa(), "o 2º bloqueio dura o dobro");
    }

    @Test
    void ipDeEscritorioSoTravaComMuitasFalhasPorPadrao() {
        var padrao = new LimiteTentativasLogin(5, 20, 100, 15, 1440, relogio, new ArmazenamentoTentativasMemoria());
        for (int i = 0; i < 99; i++) {
            padrao.registrarFalha("10.1.1.1", "usuario" + i);
        }
        assertDoesNotThrow(() -> padrao.verificar("10.1.1.1", "outro"));
        padrao.registrarFalha("10.1.1.1", "usuario-100");
        assertThrows(TentativasExcedidasException.class, () -> padrao.verificar("10.1.1.1", "outro"));
    }
}
