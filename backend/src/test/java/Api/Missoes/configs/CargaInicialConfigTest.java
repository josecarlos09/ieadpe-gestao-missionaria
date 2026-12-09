package Api.Missoes.configs;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cada teste roda em transação desfeita ao final: os ADMIN inativados aqui voltam ao estado anterior. */
@Transactional
class CargaInicialConfigTest extends IntegracaoBase {

    @Autowired
    UsuarioRepository repositorio;

    @Autowired
    PasswordEncoder encoder;

    @Autowired
    JdbcTemplate jdbc;

    private CargaInicialConfig carga(String login, String nome, String senha) {
        return new CargaInicialConfig(repositorio, encoder, login, nome, senha);
    }

    private void semAdminAtivo() {
        jdbc.update("UPDATE tb_usuario SET status = 'INATIVO' WHERE perfil = 'ADMIN'");
    }

    @Test
    void criaAdminQuandoNaoHaAdminAtivo() {
        semAdminAtivo();
        String login = UsuariosTeste.loginUnico("admin-inicial");
        carga(login, "Administrador", "Inicial2026").run(null);
        UsuarioModel criado = repositorio.findByLoginIgnoreCase(login).orElseThrow();
        assertThat(criado.getPerfil()).isEqualTo(PerfilUsuario.ADMIN);
        assertThat(criado.getStatus()).isEqualTo(StatusUsuario.ATIVO);
        assertThat(encoder.matches("Inicial2026", criado.getSenha())).isTrue();
    }

    @Test
    void naoCriaSegundoAdmin() {
        semAdminAtivo();
        carga(UsuariosTeste.loginUnico("primeiro"), "Primeiro", "Inicial2026").run(null);
        String segundo = UsuariosTeste.loginUnico("segundo");
        carga(segundo, "Segundo", "Inicial2026").run(null);
        assertThat(repositorio.findByLoginIgnoreCase(segundo)).isEmpty();
    }

    @Test
    void semVariaveisNaoCriaNada() {
        semAdminAtivo();
        long antes = repositorio.count();
        carga("", "", "").run(null);
        assertThat(repositorio.count()).isEqualTo(antes);
    }

    @Test
    void senhaFracaImpedeASubida() {
        semAdminAtivo();
        assertThatThrownBy(() -> carga(UsuariosTeste.loginUnico("fraca"), "Admin", "123").run(null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_SENHA");
    }
}
