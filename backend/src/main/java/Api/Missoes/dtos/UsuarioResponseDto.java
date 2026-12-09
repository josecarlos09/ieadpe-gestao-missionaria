package Api.Missoes.dtos;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;

import java.time.LocalDateTime;
import java.util.UUID;

/** Usuário como a API o expõe: nunca inclui a senha nem a versão da credencial. */
public record UsuarioResponseDto(UUID id, String login, String nome, String email, PerfilUsuario perfil,
                                 StatusUsuario status, LocalDateTime criadoEm, LocalDateTime atualizadoEm,
                                 long versao) {

    public static UsuarioResponseDto de(UsuarioModel u) {
        return new UsuarioResponseDto(u.getUsuarioId(), u.getLogin(), u.getNome(), u.getEmail(), u.getPerfil(),
                u.getStatus(), u.getCriadoEm(), u.getAtualizadoEm(), u.getVersao());
    }
}
