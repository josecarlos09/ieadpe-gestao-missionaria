package Api.Missoes.utils;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * Relógio da aplicação no fuso configurado ({@code aplicacao.timezone}), acessível também por entidades JPA, que não
 * recebem injeção de dependência. O {@code DateConfig} define o relógio na inicialização; os testes podem trocá-lo.
 */
public final class Relogio {

    private static volatile Clock clock = Clock.system(ZoneId.of("America/Recife"));

    private Relogio() {
    }

    public static void definir(Clock novo) {
        clock = novo;
    }

    public static Clock atual() {
        return clock;
    }

    public static LocalDateTime agora() {
        return LocalDateTime.now(clock);
    }
}
