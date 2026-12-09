package Api.Missoes.configs.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;

/**
 * Contadores no PostgreSQL ({@code tb_tentativa_login}, V23): compartilhados entre réplicas e preservados num
 * reinício. A soma de cada falha é atômica ({@code fn_registrar_falha_login}, linha travada).
 * Transação própria: o contador fica gravado mesmo que o login termine em erro.
 */
@Component
public class ArmazenamentoTentativasBanco implements ArmazenamentoTentativas {

    private final JdbcTemplate jdbc;

    public ArmazenamentoTentativasBanco(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static OffsetDateTime em(Instant instante) {
        return instante.atOffset(ZoneOffset.UTC);
    }

    private static String intervalo(Duration d) {
        return d.toSeconds() + " seconds";
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public Instant bloqueadoAte(Collection<String> chaves, Instant agora) {
        if (chaves.isEmpty()) {
            return null;
        }
        String marcadores = String.join(",", java.util.Collections.nCopies(chaves.size(), "?"));
        var args = new java.util.ArrayList<Object>(chaves);
        args.add(em(agora));
        OffsetDateTime ate = jdbc.queryForObject("SELECT max(bloqueado_ate) FROM tb_tentativa_login WHERE chave IN ("
                + marcadores + ") AND bloqueado_ate > ?", OffsetDateTime.class, args.toArray());
        return ate == null ? null : ate.toInstant();
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Instant registrarFalha(String chave, int maximo, Instant agora, Duration janela, Duration base, Duration teto) {
        OffsetDateTime ate = jdbc.queryForObject("SELECT fn_registrar_falha_login(?, ?, ?, ?::interval, ?::interval, ?::interval)",
                OffsetDateTime.class, chave, maximo, em(agora), intervalo(janela), intervalo(base), intervalo(teto));
        return ate == null ? null : ate.toInstant();
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void limpar(String chave) {
        jdbc.update("DELETE FROM tb_tentativa_login WHERE chave = ?", chave);
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public int limparAntigos(Instant agora) {
        return jdbc.update("DELETE FROM tb_tentativa_login WHERE atualizado_em < ? AND (bloqueado_ate IS NULL OR bloqueado_ate <= ?)",
                em(agora.minus(Duration.ofDays(1))), em(agora));
    }
}
