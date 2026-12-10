package Api.Missoes.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Pedido de recuperação de senha: login ou e-mail cadastrado. */
public record RecuperacaoRecordDto(@NotBlank(message = "Informe o usuário ou o e-mail.") @Size(max = 254)
                                   String identificador) {
}
