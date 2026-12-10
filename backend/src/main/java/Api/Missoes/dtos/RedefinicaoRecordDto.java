package Api.Missoes.dtos;

import Api.Missoes.validates.SenhaConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Nova senha escolhida pelo link recebido por e-mail. */
public record RedefinicaoRecordDto(@NotBlank @Size(max = 200) String token,
                                   @NotBlank(message = "Informe a nova senha.") @SenhaConstraint String novaSenha) {
}
