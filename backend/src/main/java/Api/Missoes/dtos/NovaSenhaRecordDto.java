package Api.Missoes.dtos;

import Api.Missoes.validates.SenhaConstraint;
import jakarta.validation.constraints.NotBlank;

/** Redefinição de senha de outro usuário, feita por um perfil administrativo. */
public record NovaSenhaRecordDto(@NotBlank(message = "Informe a nova senha.") @SenhaConstraint String novaSenha) {
}
