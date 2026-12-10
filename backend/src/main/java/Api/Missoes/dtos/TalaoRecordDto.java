package Api.Missoes.dtos;

import Api.Missoes.validates.ValorFaceConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** O número é o impresso no talão, informado por quem cadastra (o sistema nunca gera). */
public record TalaoRecordDto(
        @NotBlank(message = "Informe o número do talão.")
        @Pattern(regexp = "^\\s*[0-9A-Za-z-]{1,20}\\s*$", message = "Use até 20 letras, números ou hífen no número.")
        String numero,
        @NotNull(message = "Informe o valor do talão.")
        @ValorFaceConstraint
        BigDecimal valorFace,
        @Size(max = 500, message = "Observações com no máximo 500 caracteres.")
        String observacoes) {
}
