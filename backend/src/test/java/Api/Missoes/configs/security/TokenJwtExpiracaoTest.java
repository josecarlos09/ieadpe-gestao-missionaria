package Api.Missoes.configs.security;

import Api.Missoes.enums.PerfilUsuario;

import Api.Missoes.enums.StatusUsuario;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Expiração do token de 12 h provada com relógio injetável, sem esperar 12 horas
 * (item "não executado" da auditoria de 20/11/2026).
 */
class TokenJwtExpiracaoTest {

    private static final long DOZE_HORAS_MS = 43_200_000L;

    /** Relógio que o teste avança manualmente. */
    static final class RelogioAjustavel extends Clock {
        private Instant agora;

        RelogioAjustavel(Instant inicio) {
            this.agora = inicio;
        }

        void avancar(Duration duracao) {
            agora = agora.plus(duracao);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return agora;
        }
    }

    private TokenJwt tokenJwt(Clock relogio) {
        var tokenJwt = new TokenJwt();
        ReflectionTestUtils.setField(tokenJwt, "jwtSecret", Base64.getEncoder().encodeToString(new byte[64]));
        ReflectionTestUtils.setField(tokenJwt, "jwtExpirationMs", DOZE_HORAS_MS);
        tokenJwt.inicializarChave();
        tokenJwt.setClock(relogio);
        return tokenJwt;
    }

    @Test
    void tokenValeAte12HorasEDeixaDeValerDepois() {
        var relogio = new RelogioAjustavel(Instant.parse("2026-11-20T08:00:00Z"));
        var tokenJwt = tokenJwt(relogio);
        String token = tokenJwt.gerarJwtDoUsuario(
                new UsuarioDetailsImpl(UUID.randomUUID(), "ana", "x", PerfilUsuario.AGENTE, StatusUsuario.ATIVO, 0));

        assertTrue(tokenJwt.validacaoJwt(token), "recém-emitido");
        relogio.avancar(Duration.ofHours(11).plusMinutes(59).plusSeconds(59));
        assertTrue(tokenJwt.validacaoJwt(token), "11:59:59 depois da emissão ainda vale");
        assertTrue(tokenJwt.lerIdentidade(token).isPresent());

        relogio.avancar(Duration.ofSeconds(2));
        assertFalse(tokenJwt.validacaoJwt(token), "12:00:01 depois da emissão está expirado");
        assertFalse(tokenJwt.lerIdentidade(token).isPresent(), "token expirado não autentica");
    }

    @Test
    void tokenEmitidoComRelogioAdiantadoNaoEAceitoAntesDaHora() {
        // A expiração é calculada a partir do relógio da aplicação, não do relógio do sistema operacional.
        var relogio = new RelogioAjustavel(Instant.parse("2026-11-20T08:00:00Z"));
        var tokenJwt = tokenJwt(relogio);
        String token = tokenJwt.gerarJwtDoUsuario(
                new UsuarioDetailsImpl(UUID.randomUUID(), "ana", "x", PerfilUsuario.AGENTE, StatusUsuario.ATIVO, 0));
        relogio.avancar(Duration.ofDays(2));
        assertFalse(tokenJwt.validacaoJwt(token));
    }
}
