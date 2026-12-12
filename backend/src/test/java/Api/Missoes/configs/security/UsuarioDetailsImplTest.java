package Api.Missoes.configs.security;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class UsuarioDetailsImplTest {

    private UsuarioDetailsImpl com(PerfilUsuario perfil, StatusUsuario status) {
        return new UsuarioDetailsImpl(UUID.randomUUID(), "ana", "{bcrypt}x", perfil, status, 0);
    }

    @Test
    void ativoPodeAutenticar() {
        assertThat(com(PerfilUsuario.COORDENACAO, StatusUsuario.ATIVO).isEnabled()).isTrue();
    }

    @Test
    void inativoFicaDesabilitado() {
        assertThat(com(PerfilUsuario.ADMIN, StatusUsuario.INATIVO).isEnabled()).isFalse();
    }

    @Test
    void autoridadeUnicaDerivadaDoPerfil() {
        var u = com(PerfilUsuario.COORDENACAO, StatusUsuario.ATIVO);
        assertThat(u.getAuthorities()).extracting(GrantedAuthority::getAuthority).containsExactly("ROLE_COORDENACAO");
        assertThat(u.getPerfil()).isEqualTo(PerfilUsuario.COORDENACAO);
        assertThat(u.getUsername()).isEqualTo("ana");
    }
}
