package Api.Missoes.dtos;

import Api.Missoes.validates.SenhaConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Usuário de acesso do agente (perfil AGENTE). */
public record AcessoAgenteRecordDto(
        @NotBlank(message = "Informe o login.")
        @Size(max = 60, message = "Login com no máximo 60 caracteres.")
        @Pattern(regexp = "^\\s*[A-Za-z0-9._-]+\\s*$", message = "Use letras, números, ponto, hífen ou sublinhado no login.")
        String login,
        @NotBlank(message = "Informe a senha inicial.")
        @SenhaConstraint
        String senha) {
}
