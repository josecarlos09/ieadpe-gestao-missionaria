package Api.Missoes;

import Api.Missoes.suporte.IntegracaoBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;

class MissoesApplicationTests extends IntegracaoBase {

    @Autowired
    ApplicationContext contexto;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void contextoSobe() {
        assertThat(contexto).isNotNull();
    }

    @Test
    void migracoesAplicadas() {
        Integer aplicadas = jdbc.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE success = true AND version IS NOT NULL", Integer.class);
        assertThat(aplicadas).isPositive();
    }
}
