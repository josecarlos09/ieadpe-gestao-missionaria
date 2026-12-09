package Api.Missoes.repositorys;

import Api.Missoes.suporte.IntegracaoBase;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Restrições do esquema que protegem os dados mesmo se a API falhar: unicidade do login sem diferenciar maiúsculas,
 * perfis válidos e trilha de auditoria somente de inserção.
 */
class EsquemaBancoTest extends IntegracaoBase {

    @Autowired
    JdbcTemplate jdbc;

    @AfterEach
    void limpar() {
        jdbc.update("DELETE FROM tb_usuario WHERE login LIKE 'esquema-%'");
    }

    private void inserirUsuario(String login, String perfil) {
        jdbc.update("INSERT INTO tb_usuario (login, nome, senha, perfil, status, criado_em, atualizado_em) "
                + "VALUES (?, 'Teste', '{noop}x', ?, 'ATIVO', now(), now())", login, perfil);
    }

    @Test
    void loginUnicoSemDiferenciarCaixa() {
        inserirUsuario("esquema-Maria", "ADMIN");
        assertThatThrownBy(() -> inserirUsuario("esquema-maria", "ADMIN"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void perfilInvalidoRecusado() {
        assertThatThrownBy(() -> inserirUsuario("esquema-gerente", "GERENTE"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void auditoriaNaoAceitaUpdateNemDelete() {
        jdbc.update("INSERT INTO tb_auditoria (data_hora, operacao, entidade, resultado) "
                + "VALUES (now(), 'LOGIN', 'USUARIO', 'SUCESSO')");
        assertThatThrownBy(() -> jdbc.update("UPDATE tb_auditoria SET entidade = 'X'"))
                .isInstanceOf(DataAccessException.class)
                .rootCause().hasMessageContaining("somente leitura");
        assertThatThrownBy(() -> jdbc.update("DELETE FROM tb_auditoria"))
                .isInstanceOf(DataAccessException.class)
                .rootCause().hasMessageContaining("somente leitura");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_auditoria", Integer.class)).isPositive();
    }
}
