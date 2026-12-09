package Api.Missoes.configs.saude;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Saúde do Redis (componente {@code redis}), no lugar da checagem padrão do Spring Boot
 * ({@code management.health.redis.enabled=false}).
 *
 * <p>O Redis é <b>opcional</b> por projeto: sem ele, os contadores do limite de login vão para o PostgreSQL e o
 * cache do Início fica desligado (RedisConfig, CacheResumos). Por isso:</p>
 * <ul>
 *   <li>respondeu ao PING dentro do prazo → UP;</li>
 *   <li>lento além do prazo ou fora do ar → {@link StatusSaude#DEGRADADO} (HTTP 200), com o motivo nos detalhes
 *       e um aviso no log na mudança de estado. Não é DOWN: a aplicação continua atendendo;</li>
 *   <li>não entra na liveness nem na readiness; aparece no {@code /actuator/health} geral e no grupo
 *       {@code dependencias};</li>
 *   <li>ao voltar, a próxima consulta já responde UP (sem reiniciar a API).</li>
 * </ul>
 */
@Component("redis")
@ConditionalOnProperty(name = "aplicacao.redis.habilitado", havingValue = "true")
public class RedisSaudeIndicator implements HealthIndicator, AutoCloseable {

    private static final Logger LOG = LogManager.getLogger(RedisSaudeIndicator.class);

    private final RedisConnectionFactory conexoes;
    private final VerificacaoComPrazo verificacao;
    private final AtomicBoolean degradadoAntes = new AtomicBoolean(false);

    public RedisSaudeIndicator(RedisConnectionFactory conexoes,
                               @Value("${aplicacao.saude.prazo-redis-ms:1000}") long prazoMs) {
        this.conexoes = conexoes;
        this.verificacao = new VerificacaoComPrazo("redis", Duration.ofMillis(prazoMs));
    }

    @Override
    public Health health() {
        var resultado = verificacao.executar(() -> {
            try (RedisConnection conexao = conexoes.getConnection()) {
                return conexao.ping();
            }
        });
        if (resultado.ok()) {
            if (degradadoAntes.compareAndSet(true, false)) {
                LOG.info("Saúde: Redis respondeu de novo ({} ms); dependência normalizada.", resultado.milissegundos());
            }
            return Health.up().withDetail("tempoMs", resultado.milissegundos()).build();
        }
        String motivo = resultado.semResposta()
                ? "sem resposta em " + verificacao.prazo().toMillis() + " ms"
                : "indisponível (" + resultado.erro().getClass().getSimpleName() + ")";
        if (degradadoAntes.compareAndSet(false, true)) {
            LOG.warn("Saúde: Redis {}. A aplicação segue atendendo (limite de login no PostgreSQL, cache desligado).",
                    motivo);
        }
        return Health.status(StatusSaude.DEGRADADO)
                .withDetail("motivo", motivo)
                .withDetail("impacto", "limite de login no PostgreSQL e Início sem cache")
                .build();
    }

    @Override
    public void close() {
        verificacao.close();
    }
}
