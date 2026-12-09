package Api.Missoes.configs.saude;

import org.springframework.boot.health.contributor.Status;

/**
 * Situações de saúde próprias da aplicação.
 *
 * <p>{@link #DEGRADADO}: a aplicação atende, mas uma dependência <b>opcional</b> (o Redis) está lenta ou fora.
 * Fica entre DOWN e UP na ordem de agregação ({@code management.endpoint.health.status.order}) e responde HTTP 200
 * ({@code http-mapping}): um monitor externo vê a degradação pelo texto, sem confundir com queda total.</p>
 */
public final class StatusSaude {

    public static final Status DEGRADADO =
            new Status("DEGRADADO", "Aplicação atendendo; dependência opcional lenta ou indisponível.");

    private StatusSaude() {
    }
}
