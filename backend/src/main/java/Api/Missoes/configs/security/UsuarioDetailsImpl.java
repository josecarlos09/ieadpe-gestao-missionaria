package Api.Missoes.configs.security;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import com.fasterxml.jackson.annotation.JsonIgnore;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Usuário autenticado. A autoridade é derivada do perfil ({@code ROLE_<PERFIL>}); a situação define se a conta está
 * habilitada; {@code versaoCredencial} é comparada com a do token a cada requisição.
 */
public class UsuarioDetailsImpl implements UserDetails {

    private final UUID usuarioId;
    private final String login;
    @JsonIgnore
    private final String senha;
    private final PerfilUsuario perfil;
    private final StatusUsuario status;
    private final long versaoCredencial;

    public UsuarioDetailsImpl(UUID usuarioId, String login, String senha, PerfilUsuario perfil, StatusUsuario status,
                              long versaoCredencial) {
        this.usuarioId = usuarioId;
        this.login = login;
        this.senha = senha;
        this.perfil = perfil;
        this.status = status;
        this.versaoCredencial = versaoCredencial;
    }

    public static UsuarioDetailsImpl build(UsuarioModel usuario) {
        return new UsuarioDetailsImpl(usuario.getUsuarioId(), usuario.getLogin(), usuario.getSenha(),
                usuario.getPerfil(), usuario.getStatus(), usuario.getVersaoCredencial());
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority(perfil.autoridade()));
    }

    @Override
    public String getPassword() {
        return senha;
    }

    @Override
    public String getUsername() {
        return login;
    }

    @Override
    public boolean isEnabled() {
        return status == StatusUsuario.ATIVO;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public String getLogin() {
        return login;
    }

    public PerfilUsuario getPerfil() {
        return perfil;
    }

    public StatusUsuario getStatus() {
        return status;
    }

    public long getVersaoCredencial() {
        return versaoCredencial;
    }
}
