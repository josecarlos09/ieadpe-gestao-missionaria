package Api.Missoes.configs.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

/**
 * Sessões encerradas por "Sair" ({@code tb_sessao_encerrada}, V28), decisão do dono de 06/12/2026: o mesmo usuário
 * pode estar conectado em vários aparelhos e abas, e sair num deles encerra só aquela sessão.
 *
 * <p>Fica no PostgreSQL (e não só no Redis, que é opcional) para valer depois de reiniciar a API e entre réplicas.
 * A consulta é pela chave primária, uma por requisição autenticada.</p>
 */
@Component
public class SessoesEncerradas {

    private final JdbcTemplate jdbc;

    public SessoesEncerradas(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Encerra a sessão até o token expirar. Repetir não dá erro. */
    public void encerrar(UUID sessaoId, UUID usuarioId, Instant expiraEm) {
        jdbc.update("INSERT INTO tb_sessao_encerrada (sessao_id, usuario_id, expira_em) VALUES (?, ?, ?) "
                + "ON CONFLICT (sessao_id) DO NOTHING", sessaoId, usuarioId, Timestamp.from(expiraEm));
    }

    public boolean encerrada(UUID sessaoId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM tb_sessao_encerrada WHERE sessao_id = ?)", Boolean.class, sessaoId));
    }

    /** Apaga as sessões cujo token já expirou (não precisam mais ser lembradas). */
    public int limparExpiradas(Instant agora) {
        return jdbc.update("DELETE FROM tb_sessao_encerrada WHERE expira_em < ?", Timestamp.from(agora));
    }
}
