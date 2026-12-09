package Api.Missoes.dtos;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.validates.GruposValidacao;
import Api.Missoes.validates.SenhaConstraint;
import jakarta.validation.constraints.*;

/**
 * Cadastro e alteração de usuário. A senha só é obrigatória (e só é lida) no cadastro; na alteração ela é ignorada
 * (a redefinição tem rota própria).
 */
public record UsuarioRecordDto(
        @NotBlank(message = "Informe o login.")
        @Size(max = 60, message = "Login com no máximo 60 caracteres.")
        @Pattern(regexp = "^\s*[A-Za-z0-9._-]+\s*$", message = "Use letras, números, ponto, hífen ou sublinhado no login.")
        String login,
        @NotBlank(message = "Informe o nome.")
        @Size(max = 120, message = "Nome com no máximo 120 caracteres.")
        String nome,
        @Email(message = "E-mail inválido.")
        @Size(max = 160, message = "E-mail com no máximo 160 caracteres.")
        String email,
        @NotNull(message = "Informe o perfil.")
        PerfilUsuario perfil,
        @NotBlank(message = "Informe a senha inicial.", groups = GruposValidacao.Cadastro.class)
        @SenhaConstraint(groups = GruposValidacao.Cadastro.class)
        String senha) {
}
