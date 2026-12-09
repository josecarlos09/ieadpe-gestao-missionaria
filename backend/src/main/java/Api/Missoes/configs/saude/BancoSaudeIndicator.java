package Api.Missoes.configs.saude;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Saúde do PostgreSQL (componente {@code db}), no lugar da checagem padrão
 * ({@code management.health.db.enabled=false}), com prazo máximo.
 *
 * <p>O banco é <b>essencial</b>: sem ele nenhuma consulta nem venda funciona (a API responde 503 com
 * {@code Retry-After}). Por isso o banco fora do ar ou sem resposta dentro do prazo é DOWN, e o componente entra
 * na <b>readiness</b> (a API não está pronta para atender) e no {@code /actuator/health} geral. Não entra na
 * <b>liveness</b>: o processo continua vivo e se recupera sozinho quando o banco volta, sem reinício.</p>
 *
 * <p>Sem o prazo, a checagem esperaria o {@code connection-timeout} do pool (5 s) a cada consulta.</p>
 */
@Component("db")
public class BancoSaudeIndicator implements HealthIndicator, AutoCloseable {

    private static final Logger LOG = LogManager.getLogger(BancoSaudeIndicator.class);
    private static final int VALIDACAO_SEGUNDOS = 2;

    private final DataSource dataSource;
    private final VerificacaoComPrazo verificacao;
    private final AtomicBoolean foraAntes = new AtomicBoolean(false);

    public BancoSaudeIndicator(DataSource dataSource,
                               @Value("${aplicacao.saude.prazo-banco-ms:2000}") long prazoMs) {
        this.dataSource = dataSource;
        this.verificacao = new VerificacaoComPrazo("banco", Duration.ofMillis(prazoMs));
    }

    @Override
    public Health health() {
        var resultado = verificacao.executar(() -> {
            try (Connection conexao = dataSource.getConnection()) {
                if (!conexao.isValid(VALIDACAO_SEGUNDOS)) {
                    throw new IllegalStateException("conexão inválida");
                }
                return true;
            }
        });
        if (resultado.ok()) {
            if (foraAntes.compareAndSet(true, false)) {
                LOG.info("Saúde: PostgreSQL respondeu de novo ({} ms).", resultado.milissegundos());
            }
            return Health.up().withDetail("banco", "PostgreSQL").withDetail("tempoMs", resultado.milissegundos()).build();
        }
        String motivo = resultado.semResposta()
                ? "sem resposta em " + verificacao.prazo().toMillis() + " ms"
                : "indisponível (" + resultado.erro().getClass().getSimpleName() + ")";
        if (foraAntes.compareAndSet(false, true)) {
            LOG.error("Saúde: PostgreSQL {}. As requisições que usam o banco respondem 503 até ele voltar.", motivo);
        }
        return Health.down().withDetail("banco", "PostgreSQL").withDetail("motivo", motivo).build();
    }

    @Override
    public void close() {
        verificacao.close();
    }
}
