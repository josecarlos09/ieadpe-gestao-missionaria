package Api.Missoes.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRecordDto(
        @NotBlank(message = "Informe o usuário.") @Size(max = 60, message = "Usuário com no máximo 60 caracteres.")
        String login,
        @NotBlank(message = "Informe a senha.") @Size(max = 72, message = "Senha com no máximo 72 caracteres.")
        String senha) {
}
