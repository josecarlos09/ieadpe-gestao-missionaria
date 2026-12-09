package Api.Missoes.configs;

import Api.Missoes.configs.security.ArmazenamentoTentativasBanco;
import Api.Missoes.configs.security.ArmazenamentoTentativasRedis;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * Redis (29/11/2026), ligado por {@code aplicacao.redis.habilitado=true} ({@code REDIS_ENABLED}).
 *
 * <p>Usos, todos temporários e reconstruíveis (o PostgreSQL continua sendo a fonte de todos os dados):</p>
 * <ul>
 *   <li><b>Contadores do limite de login</b> ({@link ArmazenamentoTentativasRedis}): atômicos (script Lua),
 *   compartilhados entre réplicas, com TTL. Se o Redis falhar, os contadores passam para o PostgreSQL
 *   (V23): o limite nunca é desligado.</li>
 *   <li><b>Cache do gráfico do Início</b> ({@link CacheResumos}): vendas por mês, TTL curto e invalidação depois
 *   do commit de qualquer mudança em vendas. Se o Redis falhar, a consulta vai direto ao banco.</li>
 * </ul>
 * <p>Sem o Redis ({@code REDIS_ENABLED=false}, padrão fora do Docker), tudo funciona como antes: contadores no
 * PostgreSQL e sem cache.</p>
 */
@Configuration
@ConditionalOnProperty(name = "aplicacao.redis.habilitado", havingValue = "true")
public class RedisConfig {

    @Bean
    @Primary
    public ArmazenamentoTentativasRedis armazenamentoTentativasRedis(StringRedisTemplate redis,
                                                                     ArmazenamentoTentativasBanco banco) {
        return new ArmazenamentoTentativasRedis(redis, banco);
    }
}
