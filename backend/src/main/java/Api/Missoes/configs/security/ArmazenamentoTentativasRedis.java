package Api.Missoes.configs.security;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Contadores do limite de login no Redis: mesmas regras de {@code fn_registrar_falha_login} (V23), executadas de
 * forma atômica num script Lua (sem corrida entre réplicas). Cada chave expira sozinha (TTL = bloqueio vigente
 * ou janela, mais 24 h para lembrar os bloqueios anteriores do bloqueio progressivo).
 *
 * <p><b>Falha segura:</b> se o Redis não responder, a operação vai para o PostgreSQL ({@link ArmazenamentoTentativasBanco}).
 * O limite continua valendo; o que se perde é só o histórico de falhas que estava no Redis (a contagem recomeça no
 * banco). Nunca há liberação geral das tentativas.</p>
 */
public class ArmazenamentoTentativasRedis implements ArmazenamentoTentativas {

    private static final Logger logger = LogManager.getLogger(ArmazenamentoTentativasRedis.class);
    public static final String PREFIXO = "missoes:login:";

    // KEYS[1]=chave; ARGV: maximo, agora(ms), janela(ms), base(ms), teto(ms). Devolve o "bloqueado até" (ms) desta
    // falha ou -1. Campos: f=falhas, i=início da janela, b=bloqueado até, n=bloqueios, a=atualizado.
    private static final DefaultRedisScript<Long> REGISTRAR = new DefaultRedisScript<>("""
            local k = KEYS[1]
            local maximo, agora, janela, base, teto = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3]), tonumber(ARGV[4]), tonumber(ARGV[5])
            local f = tonumber(redis.call('HGET', k, 'f') or '0')
            local i = tonumber(redis.call('HGET', k, 'i') or ARGV[2])
            local b = tonumber(redis.call('HGET', k, 'b') or '0')
            local n = tonumber(redis.call('HGET', k, 'n') or '0')
            local a = tonumber(redis.call('HGET', k, 'a') or ARGV[2])
            if b > agora then return -1 end
            if a < agora - 86400000 then n = 0 end
            if b > 0 or i + janela <= agora then f = 0; i = agora; b = 0 end
            f = f + 1
            local resultado = -1
            if f >= maximo then
              local d = base * (2 ^ math.min(n, 20))
              if d > teto then d = teto end
              b = agora + d; n = n + 1; resultado = b
            end
            redis.call('HSET', k, 'f', f, 'i', i, 'b', b, 'n', n, 'a', agora)
            local vida = math.max(b - agora, janela) + 86400000
            redis.call('PEXPIRE', k, vida)
            return resultado
            """, Long.class);

    private final StringRedisTemplate redis;
    private final ArmazenamentoTentativasBanco reserva;
    private final AtomicLong ultimoAviso = new AtomicLong();

    public ArmazenamentoTentativasRedis(StringRedisTemplate redis, ArmazenamentoTentativasBanco reserva) {
        this.redis = redis;
        this.reserva = reserva;
    }

    private void avisar(DataAccessException e) {
        long agora = System.currentTimeMillis();
        long antes = ultimoAviso.get();
        if (agora - antes > 60_000 && ultimoAviso.compareAndSet(antes, agora)) {
            logger.warn("Redis indisponível para o limite de login ({}); usando os contadores do PostgreSQL.",
                    e.getClass().getSimpleName());
        }
    }

    @Override
    public Instant bloqueadoAte(Collection<String> chaves, Instant agora) {
        try {
            long maior = 0;
            for (String chave : chaves) {
                Object b = redis.opsForHash().get(PREFIXO + chave, "b");
                if (b != null) {
                    maior = Math.max(maior, Long.parseLong(b.toString()));
                }
            }
            // O banco também é consultado: um bloqueio iniciado lá enquanto o Redis estava fora continua valendo.
            Instant doBanco = reserva.bloqueadoAte(chaves, agora);
            Instant doRedis = maior > agora.toEpochMilli() ? Instant.ofEpochMilli(maior) : null;
            if (doBanco == null) {
                return doRedis;
            }
            return doRedis == null || doBanco.isAfter(doRedis) ? doBanco : doRedis;
        } catch (DataAccessException e) {
            avisar(e);
            return reserva.bloqueadoAte(chaves, agora);
        }
    }

    @Override
    public Instant registrarFalha(String chave, int maximo, Instant agora, Duration janela, Duration base, Duration teto) {
        try {
            Long ate = redis.execute(REGISTRAR, List.of(PREFIXO + chave), String.valueOf(maximo),
                    String.valueOf(agora.toEpochMilli()), String.valueOf(janela.toMillis()),
                    String.valueOf(base.toMillis()), String.valueOf(teto.toMillis()));
            return ate == null || ate < 0 ? null : Instant.ofEpochMilli(ate);
        } catch (DataAccessException e) {
            avisar(e);
            return reserva.registrarFalha(chave, maximo, agora, janela, base, teto);
        }
    }

    @Override
    public void limpar(String chave) {
        try {
            redis.delete(PREFIXO + chave);
        } catch (DataAccessException e) {
            avisar(e);
        }
        reserva.limpar(chave);
    }

    @Override
    public int limparAntigos(Instant agora) {
        // No Redis cada chave expira sozinha (TTL); só o banco precisa de limpeza.
        return reserva.limparAntigos(agora);
    }
}
