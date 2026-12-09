package Api.Missoes.dtos;

import Api.Missoes.validates.SenhaConstraint;
import jakarta.validation.constraints.NotBlank;

/** Troca da própria senha: exige a senha atual. */
public record SenhaRecordDto(
        @NotBlank(message = "Informe a senha atual.") String senhaAtual,
        @NotBlank(message = "Informe a nova senha.") @SenhaConstraint String novaSenha) {
}
