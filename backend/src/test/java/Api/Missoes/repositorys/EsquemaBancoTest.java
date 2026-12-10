package Api.Missoes.repositorys;

import Api.Missoes.suporte.IntegracaoBase;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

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
        jdbc.update("DELETE FROM tb_associacao_talao WHERE talao_id IN (SELECT talao_id FROM tb_talao WHERE numero LIKE 'ESQ%')");
        jdbc.update("DELETE FROM tb_talao WHERE numero LIKE 'ESQ%'");
        jdbc.update("DELETE FROM tb_agente WHERE nome LIKE 'Esquema %'");
        jdbc.update("DELETE FROM tb_area WHERE nome LIKE 'Esquema %'");
        jdbc.update("DELETE FROM tb_congregacao WHERE nome LIKE 'Esquema %'");
        jdbc.update("DELETE FROM tb_usuario WHERE login LIKE 'esquema-%'");
    }

    private UUID inserirAgente(String nome, String cpf) {
        UUID area = jdbc.queryForObject("INSERT INTO tb_area (nome, ativo, criado_em, atualizado_em) "
                + "VALUES (?, true, now(), now()) RETURNING area_id", UUID.class, "Esquema Área " + nome);
        UUID congregacao = jdbc.queryForObject("INSERT INTO tb_congregacao (nome, ativo, criado_em, atualizado_em) "
                + "VALUES (?, true, now(), now()) RETURNING congregacao_id", UUID.class, "Esquema Cong " + nome);
        return jdbc.queryForObject("INSERT INTO tb_agente (nome, cpf, congregacao_id, area_id, situacao, data_cadastro, "
                + "criado_em, atualizado_em) VALUES (?, ?, ?, ?, 'ATIVO', current_date, now(), now()) RETURNING agente_id",
                UUID.class, "Esquema " + nome, cpf, congregacao, area);
    }

    private UUID inserirTalao(String numero, String valor) {
        return jdbc.queryForObject("INSERT INTO tb_talao (numero, valor_face, situacao, criado_em, atualizado_em) "
                + "VALUES (?, ?::numeric, 'DISPONIVEL', now(), now()) RETURNING talao_id", UUID.class, numero, valor);
    }

    private void abrirAssociacao(UUID talao, UUID agente) {
        jdbc.update("INSERT INTO tb_associacao_talao (talao_id, agente_id, inicio) VALUES (?, ?, now())", talao, agente);
    }

    @Test
    void talaoNaoAceitaValorDeFaceForaDaLista() {
        assertThatThrownBy(() -> inserirTalao("ESQ1", "5.00")).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void mesmoNumeroComValorDiferenteAceito() {
        inserirTalao("ESQ2", "10.00");
        inserirTalao("ESQ2", "20.00");
        assertThatThrownBy(() -> inserirTalao("ESQ2", "10.00")).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void talaoComAgenteExigeAgenteAtual() {
        assertThatThrownBy(() -> jdbc.update("INSERT INTO tb_talao (numero, valor_face, situacao, criado_em, atualizado_em) "
                + "VALUES ('ESQ3', 2, 'COM_AGENTE', now(), now())")).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void soUmaAssociacaoAbertaPorTalao() {
        UUID talao = inserirTalao("ESQ4", "50.00");
        abrirAssociacao(talao, inserirAgente("Ana", null));
        UUID outro = inserirAgente("Bia", null);
        assertThatThrownBy(() -> abrirAssociacao(talao, outro)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void cpfRepetidoRecusado() {
        inserirAgente("Caio", "52998224725");
        assertThatThrownBy(() -> inserirAgente("Davi", "52998224725")).isInstanceOf(DataIntegrityViolationException.class);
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
