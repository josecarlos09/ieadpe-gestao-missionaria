package Api.Missoes.repositorys;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class UsuarioRepositoryTest extends IntegracaoBase {

    @Autowired
    UsuarioRepository repositorio;

    @AfterEach
    void limpar() {
        repositorio.deleteAll(repositorio.findAll().stream().filter(u -> u.getLogin().startsWith("repo-")).toList());
    }

    private UsuarioModel salvar(String login, PerfilUsuario perfil, StatusUsuario status) {
        UsuarioModel u = new UsuarioModel();
        u.setLogin(login);
        u.setNome("Usuário " + login);
        u.setSenha("{noop}senha-teste-1");
        u.setPerfil(perfil);
        u.setStatus(status);
        return repositorio.saveAndFlush(u);
    }

    @Test
    void buscaPorLoginIgnoraCaixa() {
        UsuarioModel salvo = salvar("repo-Maria.Silva", PerfilUsuario.COORDENACAO, StatusUsuario.ATIVO);
        assertThat(repositorio.findByLoginIgnoreCase("REPO-maria.silva"))
                .get().extracting(UsuarioModel::getUsuarioId).isEqualTo(salvo.getUsuarioId());
        assertThat(repositorio.existsByLoginIgnoreCase("repo-maria.silva")).isTrue();
    }

    @Test
    void contaAdminsAtivos() {
        long antes = repositorio.countByPerfilAndStatus(PerfilUsuario.ADMIN, StatusUsuario.ATIVO);
        salvar("repo-admin1", PerfilUsuario.ADMIN, StatusUsuario.ATIVO);
        salvar("repo-admin2", PerfilUsuario.ADMIN, StatusUsuario.ATIVO);
        salvar("repo-admin3", PerfilUsuario.ADMIN, StatusUsuario.INATIVO);
        assertThat(repositorio.countByPerfilAndStatus(PerfilUsuario.ADMIN, StatusUsuario.ATIVO)).isEqualTo(antes + 2);
    }

    @Test
    void datasDeRegistroPreenchidasAoSalvar() {
        UsuarioModel salvo = salvar("repo-datas", PerfilUsuario.AGENTE, StatusUsuario.ATIVO);
        assertThat(salvo.getCriadoEm()).isNotNull();
        assertThat(salvo.getAtualizadoEm()).isNotNull();
    }
}
